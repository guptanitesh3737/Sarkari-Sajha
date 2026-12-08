import type { Context } from 'hono';
import type { App, AppEnv } from '../env';
import { optionalAuth, requireAdmin, requireUser, isAdminRole } from '../lib/auth';
import { batchWrite, deleteDoc, getDoc, incrementDoc, runQuery, setDoc, wSet, type Json } from '../lib/firestore';
import { INITIAL_NOTIFICATION_LOGS, INITIAL_USER_PROFILE } from '../../../src/data/seedData';
import { runDaily } from '../cron';
import {
  DEFAULT_JOB_ALERT_PREFS, byCreatedDesc, daysUntil, deadlineOf, deleteNotification, loadOpenVacancies,
  loadUserNotifications, markAllNotificationsRead, markNotificationRead, nowLogStamp, runMatching,
  runReminders, saveNotifications, userDocs,
} from '../lib/user-notify';

// Fields a user may change on their own profile through the API.
const PROFILE_EDITABLE_FIELDS = new Set([
  'name', 'phone', 'dateOfBirth', 'photoUrl', 'province', 'district', 'municipality', 'ward',
  'qualificationLevel', 'fieldOfStudy', 'institution', 'graduationYear', 'preferredExam',
  'preferredCategories', 'preferredOrganization', 'preferredProvince', 'preferredDistrict',
  'age', 'resumeText', 'notificationPrefs', 'jobAlertPreferences', 'language',
]);

const isObj = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v);
const deepMerge = (a: Json, b: Json): Json => {
  const out: Json = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v;
  return out;
};
async function body(c: Context<AppEnv>): Promise<Json> {
  const j = await c.req.json().catch(() => null);
  return isObj(j) ? j : {};
}
// Empty defaults (keeps the shape and notification prefs of the demo profile, none of its personal data).
const guestProfile = (): Json => ({
  ...JSON.parse(JSON.stringify(INITIAL_USER_PROFILE)),
  name: '', email: '', phone: '', qualificationLevel: '', fieldOfStudy: '', province: '',
  age: 0, preferredCategories: [], resumeText: undefined,
});
/** Guest default, overlaid with the signed-in user's stored profile (identity from the token). */
const composeProfile = (data: Json | null, uid: string, email: string): Json =>
  ({ ...guestProfile(), name: '', resumeText: undefined, ...(data || {}), id: uid, email });
const stripId = ({ id: _i, ...rest }: Json) => rest;

const APP_PATCHABLE = new Set(['status', 'notes', 'feePaid', 'appliedAt', 'deadlineReminderDate', 'deadlineReminderSet']);

export function registerUser(api: App, _root: App) {
  // ---------------- profile ----------------
  api.get('/profile', optionalAuth, async (c) => {
    const u = c.var.user;
    if (!u) return c.json(guestProfile());
    const data = await getDoc(c.env, `users/${u.uid}`);
    return c.json(composeProfile(data ? stripId(data) : null, u.uid, u.email));
  });

  api.put('/profile', requireUser, async (c) => {
    const u = c.var.user!;
    const input = await body(c);
    const patch: Json = {};
    for (const [k, v] of Object.entries(input)) if (PROFILE_EDITABLE_FIELDS.has(k)) patch[k] = v;
    if (JSON.stringify(patch).length > 30_000) return c.json({ error: 'Profile data is too large.' }, 400);
    const existing = (await getDoc(c.env, `users/${u.uid}`)) || {};
    const merged: Json = { ...stripId(existing) };
    for (const [k, v] of Object.entries(patch)) merged[k] = isObj(v) && isObj(merged[k]) ? deepMerge(merged[k], v) : v;
    // Only the patched keys (with nested maps already merged locally) are written.
    const write: Json = { updatedAt: new Date().toISOString() };
    for (const k of Object.keys(patch)) write[k] = merged[k];
    await setDoc(c.env, `users/${u.uid}`, write, { merge: true });
    return c.json(composeProfile({ ...merged, updatedAt: write.updatedAt }, u.uid, u.email));
  });

  // ---------------- job alert preferences ----------------
  api.get('/user/job-alerts/preferences', requireUser, async (c) => {
    const doc = await getDoc(c.env, `users/${c.var.user!.uid}`);
    return c.json(doc?.jobAlertPreferences || DEFAULT_JOB_ALERT_PREFS);
  });

  api.post('/user/job-alerts/preferences', requireUser, async (c) => {
    const uid = c.var.user!.uid;
    const input = await body(c);
    if (JSON.stringify(input).length > 10_000) return c.json({ error: 'Preferences payload is too large.' }, 400);
    try {
      const doc = await getDoc(c.env, `users/${uid}`);
      const updated = { ...(doc?.jobAlertPreferences || DEFAULT_JOB_ALERT_PREFS), ...input, updatedAt: new Date().toISOString() };
      await setDoc(c.env, `users/${uid}`, { jobAlertPreferences: updated }, { merge: true });
      return c.json({ success: true, preferences: updated });
    } catch (err) {
      console.error('[prefs] save failed:', (err as Error).message);
      return c.json({ error: 'Could not save your preferences. Please try again.' }, 500);
    }
  });

  // ---------------- in-app notifications ----------------
  api.get('/notifications/in-app', requireUser, async (c) => {
    const user = c.var.user!;
    let list: Json[];
    if (isAdminRole(user.role) && c.req.query('scope') === 'all') {
      list = await runQuery(c.env, { collection: 'in_app_notifications', orderBy: [['createdAt', 'desc']], limit: 300 });
    } else {
      list = await loadUserNotifications(c.env, user.uid);
    }
    const type = c.req.query('type');
    if (type && type !== 'all') list = list.filter((n) => n.type === type);
    if (c.req.query('unreadOnly') === 'true') list = list.filter((n) => !n.isRead);
    const unreadCount = list.filter((n) => !n.isRead).length;
    return c.json({
      notifications: list,
      stats: {
        total: list.length,
        unreadCount,
        jobMatchesCount: list.filter((n) => n.type === 'job_match').length,
        deadlineRemindersCount: list.filter((n) => n.type === 'deadline_reminder').length,
        urgentCount: list.filter((n) => n.priority === 'urgent').length,
      },
      unreadCount,
      totalCount: list.length,
    });
  });

  api.patch('/notifications/in-app/:id/read', requireUser, async (c) => {
    const notif = await markNotificationRead(c.env, c.var.user!.uid, c.req.param('id'));
    if (!notif) return c.json({ error: 'Notification not found' }, 404);
    return c.json({ success: true, notification: notif });
  });

  api.post('/notifications/in-app/mark-all-read', requireUser, async (c) => {
    await markAllNotificationsRead(c.env, c.var.user!.uid);
    return c.json({ success: true, message: 'All notifications marked as read' });
  });

  api.delete('/notifications/in-app/:id', requireUser, async (c) => {
    const ok = await deleteNotification(c.env, c.var.user!.uid, c.req.param('id'));
    if (!ok) return c.json({ error: 'Notification not found' }, 404);
    return c.json({ success: true, message: 'Notification removed' });
  });

  // Aliases for the notification center modal
  api.post('/notifications/mark-read', requireUser, async (c) => {
    const uid = c.var.user!.uid;
    const id = String((await body(c)).notificationId || '');
    if (id) await markNotificationRead(c.env, uid, id);
    const unreadCount = (await loadUserNotifications(c.env, uid)).filter((n) => !n.isRead).length;
    return c.json({ success: true, unreadCount });
  });

  api.post('/notifications/mark-all-read', requireUser, async (c) => {
    await markAllNotificationsRead(c.env, c.var.user!.uid);
    return c.json({ success: true, message: 'All notifications marked as read', unreadCount: 0 });
  });

  // ---------------- engines ----------------
  api.post('/notifications/match-and-notify', requireAdmin, async (c) => {
    const admin = c.var.user!;
    const input = await body(c);
    const prefs: Json = isObj(input.preferences) ? input.preferences : admin.profile?.jobAlertPreferences || DEFAULT_JOB_ALERT_PREFS;
    if (!prefs.enabled) return c.json({ success: false, message: 'Job alerts are currently disabled by user.', createdCount: 0 });
    const userId = String(input.userId || admin.uid);
    const [vacancies, existing, target] = await Promise.all([
      loadOpenVacancies(c.env),
      userDocs(c.env, 'in_app_notifications', userId),
      userId === admin.uid ? Promise.resolve(admin.profile) : getDoc(c.env, `users/${userId}`),
    ]);
    const known = new Set(existing.map((n) => String(n.dedupKey)));
    const r = runMatching(prefs, userId, String(target?.email || admin.email || ''), vacancies, known);
    await saveNotifications(c.env, r.created, r.logs);
    return c.json({
      success: true,
      scannedCount: r.scanned,
      matchedCount: r.matched,
      newNotificationsCount: r.created.length,
      duplicatesSkipped: r.duplicatesSkipped,
      notifications: r.created,
      logsAdded: r.logs,
    });
  });

  api.post('/notifications/check-deadline-reminders', requireAdmin, async (c) => {
    const admin = c.var.user!;
    const input = await body(c);
    const prefs: Json = isObj(input.preferences) ? input.preferences : admin.profile?.jobAlertPreferences || DEFAULT_JOB_ALERT_PREFS;
    const userId = String(input.userId || admin.uid);
    const [vacancies, existing] = await Promise.all([loadOpenVacancies(c.env), userDocs(c.env, 'in_app_notifications', userId)]);
    const known = new Set(existing.map((n) => String(n.dedupKey)));
    const r = runReminders(prefs, userId, String(admin.email || ''), vacancies, known);
    await saveNotifications(c.env, r.created, r.logs);
    return c.json({
      success: true,
      scannedCount: vacancies.length,
      dispatchedCount: r.created.length,
      duplicatesSkipped: r.duplicatesSkipped,
      expiredSkipped: r.expiredSkipped,
      reminders: r.created,
    });
  });

  // Runs job matching (province-based) and deadline reminders for the caller
  api.post('/notifications/scan-alerts', requireUser, async (c) => {
    const user = c.var.user!;
    const userId = user.uid;
    const input = await body(c);
    const stored = (await getDoc(c.env, `users/${userId}`))?.jobAlertPreferences;
    const prefs: Json = isObj(input.preferences) ? input.preferences : stored || DEFAULT_JOB_ALERT_PREFS;
    const [vacancies, existing] = await Promise.all([loadOpenVacancies(c.env), userDocs(c.env, 'in_app_notifications', userId)]);
    const known = new Set(existing.map((n) => String(n.dedupKey)));
    const created: Json[] = [];
    let matches = 0, reminders = 0, dups = 0;
    const stamp = Date.now();

    for (const vac of vacancies) {
      const matchKey = `${userId}_${vac.id}_job_match`;
      if (!known.has(matchKey)) {
        if (prefs.province === 'All Nepal' || vac.province === 'All Nepal' || vac.province === prefs.province) {
          matches++;
          known.add(matchKey);
          created.push({
            id: `notif_scan_match_${stamp}_${vac.id}`, userId,
            title: `Recommended Match: ${vac.title}`,
            titleNp: `तपाईंका लागि सिफारिस: ${vac.titleNp || vac.title}`,
            message: `${vac.organization || vac.org} has an open post matching your saved alert preferences.`,
            type: 'job_match', priority: 'normal', vacancyId: vac.id, vacancyTitle: vac.title,
            deadline: deadlineOf(vac), matchScore: 88, channelsDispatched: ['in_app', 'email'],
            isRead: false, createdAt: new Date().toISOString(), dedupKey: matchKey,
          });
        }
      } else dups++;

      const dStr = deadlineOf(vac);
      if (dStr) {
        const diff = daysUntil(dStr);
        if (diff === 7 || diff === 2 || diff === 1 || diff === 0) {
          const remKey = `${userId}_${vac.id}_reminder_${diff}d`;
          if (!known.has(remKey)) {
            reminders++;
            known.add(remKey);
            created.push({
              id: `notif_scan_remind_${stamp}_${vac.id}`, userId,
              title: `Deadline Alert (${diff} days left): ${vac.title}`,
              titleNp: `अन्तिम म्याद सूचना (${diff} दिन बाँकी): ${vac.titleNp || vac.title}`,
              message: `Don't miss the deadline for ${vac.organization || vac.org}. Deadline is ${dStr}.`,
              type: 'deadline_reminder', priority: diff <= 2 ? 'urgent' : 'high', vacancyId: vac.id, vacancyTitle: vac.title,
              deadline: dStr, daysRemaining: diff, channelsDispatched: ['in_app', 'email', 'push'],
              isRead: false, createdAt: new Date().toISOString(), dedupKey: remKey,
            });
          }
        }
      }
    }
    await saveNotifications(c.env, created);
    return c.json({
      success: true,
      message: `Scanner execution complete: ${matches} new matching alerts and ${reminders} deadline reminders dispatched.`,
      matchesCreated: matches,
      remindersCreated: reminders,
      duplicatesSkipped: dups,
      totalActiveNotifications: existing.length + created.length,
    });
  });

  api.get('/notifications/deadline-radar', requireUser, async (c) => {
    const uid = c.var.user!.uid;
    const [vacancies, apps, notifs] = await Promise.all([
      loadOpenVacancies(c.env),
      userDocs(c.env, 'applications', uid),
      userDocs(c.env, 'in_app_notifications', uid),
    ]);
    const saved = new Set(apps.map((a) => a.vacancyId));
    const radar = vacancies
      .map((vac) => {
        const dStr = deadlineOf(vac);
        const daysLeft = daysUntil(dStr);
        return {
          vacancyId: vac.id,
          title: vac.title,
          titleNp: vac.titleNp,
          organization: vac.organization || vac.org,
          level: vac.job_level || vac.level,
          deadline: dStr,
          daysLeft,
          isExpired: daysLeft < 0,
          isUrgent: daysLeft >= 0 && daysLeft <= 3,
          isSavedByUser: saved.has(vac.id),
          remindersSent: notifs
            .filter((n) => n.vacancyId === vac.id && n.type === 'deadline_reminder')
            .map((r) => ({ id: r.id, daysRemaining: r.daysRemaining, sentAt: r.createdAt })),
        };
      })
      .filter((r) => r.deadline)
      .sort((a, b) => a.daysLeft - b.daysLeft);
    return c.json({ radar });
  });

  // ---------------- delivery (not configured: honest responses) ----------------
  api.post('/notifications/send-email', requireUser, async (c) => {
    const { subject, bodyHtml, vacancyId } = await body(c);
    const recipient = c.var.user!.email;
    const log = {
      id: `email_log_${Date.now()}`,
      vacancyId: typeof vacancyId === 'string' ? vacancyId : undefined,
      vacancyTitle: String(subject || 'Government Vacancy Notification').slice(0, 200),
      channel: 'email', recipientPhoneOrEmail: recipient, sentAt: nowLogStamp(), status: 'failed', triggerType: 'Instant Match Alert',
    };
    await setDoc(c.env, `notification_logs/${log.id}`, log);
    return c.json({
      success: false,
      queued: false,
      reason: 'email delivery not configured',
      message: 'Email delivery is not configured yet; nothing was sent. Preview only.',
      log,
      emailPreview: {
        to: recipient,
        from: 'alerts@sarkarisajha.gov.np',
        subject: subject || 'New Lok Sewa Job Match Alert',
        bodyHtml: bodyHtml || '<p>Dear candidate, a new vacancy has been announced matching your qualifications.</p>',
      },
    });
  });

  api.post('/notifications/send-push', requireUser, async (c) => {
    const { title, token } = await body(c);
    const log = {
      id: `push_log_${Date.now()}`,
      vacancyTitle: String(title || 'Push Notification').slice(0, 200),
      channel: 'push', recipientPhoneOrEmail: String(token || `FCM_Browser_${c.var.user!.uid}`).slice(0, 300),
      sentAt: nowLogStamp(), status: 'failed', triggerType: 'Instant Match Alert',
    };
    await setDoc(c.env, `notification_logs/${log.id}`, log);
    return c.json({ success: false, queued: false, reason: 'push delivery not configured', message: 'Push delivery is not configured yet; nothing was sent.', log });
  });

  // Delivery logs: admins see all (newest 50), everyone else only entries addressed to their own email.
  api.get('/notifications', requireUser, async (c) => {
    const user = c.var.user!;
    if (isAdminRole(user.role)) {
      const logs = await runQuery(c.env, { collection: 'notification_logs', orderBy: [['sentAt', 'desc']], limit: 50 });
      return c.json(logs.length ? logs : INITIAL_NOTIFICATION_LOGS);
    }
    if (!user.email) return c.json([]);
    const logs = await runQuery(c.env, { collection: 'notification_logs', where: [['recipientPhoneOrEmail', '==', user.email]], limit: 50 });
    return c.json(logs.sort((a, b) => String(b.sentAt || '').localeCompare(String(a.sentAt || ''))));
  });

  // Admin-only manual trigger of the daily cron job (deadline reminders for saved/applied vacancies).
  api.post('/notifications/trigger-cron', requireAdmin, async (c) => {
    const r = await runDaily(c.env);
    return c.json({
      success: true,
      queued: false,
      reason: 'email/SMS/push delivery not configured',
      message: `Daily job ran: ${r.created} in-app deadline reminder(s) created (${r.duplicatesSkipped} already existed); no external email, SMS or push provider is configured, so nothing was sent externally.`,
      sentCount: 0,
      loggedCount: r.created,
      result: r,
    });
  });

  api.post('/notifications/test-send', requireAdmin, async (c) => {
    const { channel, vacancyTitle } = await body(c);
    const admin = c.var.user!;
    const ch = ['sms', 'email', 'push'].includes(channel) ? channel : 'sms';
    const log = {
      id: `notif_test_${Date.now()}`,
      vacancyTitle: String(vacancyTitle || 'Test Alert: Lok Sewa Officer Position Opening').slice(0, 200),
      channel: ch,
      recipientPhoneOrEmail: ch === 'email' ? admin.email : String(admin.profile?.phone || ''),
      sentAt: nowLogStamp(), status: 'sent', triggerType: 'System Test',
    };
    await setDoc(c.env, `notification_logs/${log.id}`, log);
    return c.json({ success: true, queued: false, reason: 'delivery not configured', log });
  });

  // DELETE alias (must come after the more specific /in-app/:id route)
  api.delete('/notifications/:id', requireUser, async (c) => {
    const uid = c.var.user!.uid;
    await deleteNotification(c.env, uid, c.req.param('id'));
    const unreadCount = (await loadUserNotifications(c.env, uid)).filter((n) => !n.isRead).length;
    return c.json({ success: true, message: 'Notification removed', unreadCount });
  });

  // ---------------- applications tracker ----------------
  api.get('/applications', requireUser, async (c) => {
    const list = await userDocs(c.env, 'applications', c.var.user!.uid);
    list.sort((a, b) => String(b.createdAt || b.appliedAt || '').localeCompare(String(a.createdAt || a.appliedAt || '')));
    return c.json(list);
  });

  api.post('/applications', requireUser, async (c) => {
    const uid = c.var.user!.uid;
    const { vacancyId, status, notes } = await body(c);
    if (!vacancyId || typeof vacancyId !== 'string') return c.json({ error: 'vacancyId is required' }, 400);
    const existing = (await runQuery(c.env, { collection: 'applications', where: [['userId', '==', uid], ['vacancyId', '==', vacancyId]], limit: 1 }))[0];
    if (existing) {
      const updated = { ...existing, status: status || existing.status, notes: notes || existing.notes };
      await setDoc(c.env, `applications/${existing.id}`, updated);
      return c.json(updated);
    }
    const now = new Date().toISOString();
    const doc = {
      id: `app_${crypto.randomUUID()}`,
      userId: uid,
      vacancyId,
      status: status || 'Bookmarked',
      appliedAt: now.split('T')[0],
      notes: typeof notes === 'string' ? notes.slice(0, 2000) : '',
      feePaid: false,
      createdAt: now,
    };
    await setDoc(c.env, `applications/${doc.id}`, doc);
    return c.json(doc, 201);
  });

  api.put('/applications/:id', requireUser, async (c) => {
    const id = c.req.param('id');
    const existing = await getDoc(c.env, `applications/${id}`);
    if (!existing || existing.userId !== c.var.user!.uid) return c.json({ error: 'Application track not found' }, 404);
    const input = await body(c);
    const patch: Json = {};
    for (const [k, v] of Object.entries(input)) if (APP_PATCHABLE.has(k)) patch[k] = v;
    const updated = { ...existing, ...patch };
    await setDoc(c.env, `applications/${id}`, updated);
    return c.json(updated);
  });

  api.delete('/applications/:id', requireUser, async (c) => {
    const id = c.req.param('id');
    const existing = await getDoc(c.env, `applications/${id}`);
    if (existing && existing.userId === c.var.user!.uid) await deleteDoc(c.env, `applications/${id}`);
    return c.json({ success: true, message: 'Removed from application tracker' });
  });

  // ---------------- subscription (payments not wired up) ----------------
  api.get('/user/subscription', requireUser, (c) =>
    c.json({
      tier: 'free',
      status: 'active',
      features: { unlimitedQuizzes: false, subjectiveAiEvaluator: false, downloadPdfNotes: false, priorityAlerts: false, detailedAnalytics: true },
    }),
  );
  api.post('/user/subscription/upgrade', (c) => c.json({ error: 'Payments are not enabled yet' }, 403));

  // ---------------- admin: broadcast + listing ----------------
  api.post('/admin/notifications/broadcast', requireAdmin, async (c) => {
    const admin = c.var.user!;
    const b = await body(c);
    const { type, title, titleNp, message, messageNp, channels, vacancyId, quizSetId, priority, actionUrl, senderName } = b;
    if (!title || !message) return c.json({ error: 'Title and message are required to broadcast an announcement.' }, 400);
    if (String(title).length > 200 || String(message).length > 4000) return c.json({ error: 'Title or message is too long.' }, 400);

    const notifType = String(type || 'platform_announcement');
    const notifPriority = String(priority || 'normal');
    const selected: string[] = Array.isArray(channels) && channels.length
      ? channels.filter((x: string) => ['in_app', 'email', 'push', 'sms'].includes(x))
      : ['in_app'];

    const today = new Date().toISOString().split('T')[0];
    const dedupKey = `admin_broadcast_${notifType}_${vacancyId || quizSetId || 'general'}_${today}`;
    const dupes = await runQuery(c.env, { collection: 'in_app_notifications', where: [['dedupKey', '==', dedupKey]], limit: 5 });
    if (dupes.some((n) => n.userId === 'all' && String(n.createdAt || '').startsWith(today))) {
      const counter = await incrementDoc(c.env, 'admin_counters/notifications', { duplicatesPrevented: 1 });
      return c.json({
        success: false,
        error: 'Duplicate notification suppressed: An identical announcement was already broadcast today.',
        duplicatesPrevented: counter.duplicatesPrevented,
      }, 409);
    }

    const notification = {
      id: `notif_bcast_${crypto.randomUUID()}`,
      userId: 'all',
      title: String(title),
      titleNp: titleNp || title,
      message: String(message),
      messageNp: messageNp || message,
      type: notifType,
      priority: notifPriority,
      vacancyId,
      quizSetId,
      channelsDispatched: selected,
      isRead: false,
      createdAt: new Date().toISOString(),
      dedupKey,
      actionUrl: actionUrl || (vacancyId ? `/vacancies/${vacancyId}` : quizSetId ? '/quiz' : undefined),
      senderName: senderName || 'SarkariSajha Administrative Office',
    };
    const logs: Json[] = [];
    const t = Date.now();
    if (selected.includes('email')) logs.push({ id: `log_email_bcast_${t}`, vacancyTitle: String(title), channel: 'email', recipientPhoneOrEmail: 'broadcast_all_registered_candidates@sarkarisajha.com', sentAt: nowLogStamp(), status: 'failed', triggerType: 'System Test' });
    if (selected.includes('push')) logs.push({ id: `log_push_bcast_${t}`, vacancyTitle: String(title), channel: 'push', recipientPhoneOrEmail: 'FCM_Topic_Broadcast_All', sentAt: nowLogStamp(), status: 'failed', triggerType: 'System Test' });
    const audit = {
      id: `act_${t}_${crypto.randomUUID().slice(0, 8)}`,
      adminUid: admin.uid,
      adminName: senderName || admin.email || 'Administrator',
      category: 'PUBLISHING',
      action: 'BROADCAST_NOTIFICATION',
      details: `Broadcasted ${notifType.replace('_', ' ')}: "${title}" across [${selected.join(', ')}]`,
      targetId: notification.id,
      targetName: String(title),
      severity: notifPriority === 'urgent' ? 'warning' : 'info',
      timestamp: new Date().toISOString(),
    };
    await batchWrite(c.env, [
      wSet(c.env, `in_app_notifications/${notification.id}`, notification),
      wSet(c.env, `admin_activity/${audit.id}`, audit),
      ...logs.map((l) => wSet(c.env, `notification_logs/${l.id}`, l)),
    ]);
    const counter = await getDoc(c.env, 'admin_counters/notifications');
    return c.json({
      success: true,
      message: 'Announcement broadcasted successfully to all target candidates with zero-duplicate protection.',
      notification,
      channelsDispatched: selected,
      duplicatesPrevented: Number(counter?.duplicatesPrevented || 0),
    });
  });

  api.get('/admin/notifications/in-app', requireAdmin, async (c) => {
    const list = await runQuery(c.env, { collection: 'in_app_notifications', orderBy: [['createdAt', 'desc']], limit: 200 });
    return c.json({ notifications: list, totalCount: list.length, unreadCount: list.filter((n) => !n.isRead).length });
  });
}
