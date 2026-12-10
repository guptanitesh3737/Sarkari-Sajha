import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/notification.dart';
import '../services/notification_store.dart';
import '../theme.dart';
import '../utils/dates.dart';
import '../widgets/bubbles.dart';
import '../widgets/common.dart';
import '../widgets/report_card.dart';
import '../widgets/sign_in_gate.dart';
import '../widgets/sky.dart';
import 'quiz_take_screen.dart';
import 'vacancy_detail_screen.dart';

/// Notification center (website: UserNotificationCenterModal): job matches,
/// deadline reminders, quizzes and announcements; mark read, mark all, dismiss.
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) => MembersOnly(title: tr('your notifications', 'तपाईंका सूचना'), child: const _Notifications());
}

class _Notifications extends StatefulWidget {
  const _Notifications();

  @override
  State<_Notifications> createState() => _NotificationsState();
}

class _NotificationsState extends State<_Notifications> {
  String _filter = 'all';
  bool _unreadOnly = false;
  final _store = NotificationStore.instance;

  @override
  void initState() {
    super.initState();
    _store.refresh();
  }

  bool _matches(InAppNotification n) {
    if (_unreadOnly && n.isRead) return false;
    return switch (_filter) {
      'job' => n.isJob,
      'deadline' => n.isDeadline,
      'quiz' => n.isQuiz,
      'announcements' => n.isAnnouncement,
      _ => true,
    };
  }

  Future<void> _markAll() async {
    try {
      await _store.markAllRead();
    } catch (e) {
      if (mounted) showSnack(context, e.toString());
    }
  }

  Future<void> _dismiss(InAppNotification n) async {
    try {
      await _store.remove(n);
    } catch (e) {
      if (mounted) showSnack(context, e.toString());
      _store.refresh();
    }
  }

  void _openVacancy(InAppNotification n) {
    _store.markRead(n);
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => VacancyDetailScreen(idOrSlug: n.vacancyId!)));
  }

  void _openQuiz(InAppNotification n) {
    _store.markRead(n);
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => QuizTakeScreen.byId(n.quizSetId!)));
  }

  @override
  Widget build(BuildContext context) {
    final filters = [
      ('all', tr('All', 'सबै')),
      ('job', tr('Jobs', 'जागिर')),
      ('deadline', tr('Deadlines', 'म्याद')),
      ('quiz', tr('Quizzes', 'क्विज')),
      ('announcements', tr('News', 'सूचना')),
    ];
    return Scaffold(
      backgroundColor: Brand.canvas,
      body: SkyBackground(
        child: SafeArea(
          bottom: false,
          child: ListenableBuilder(
            listenable: _store,
            builder: (context, _) {
              final list = _store.items.where(_matches).toList();
              final unread = _store.unread;
              return RefreshIndicator(
                onRefresh: _store.refresh,
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(16, 10, 16, 40),
                  children: [
                    Row(children: [
                      BackPill(label: tr('Back', 'पछाडि')),
                      const Spacer(),
                      if (unread > 0)
                        TextButton.icon(
                          onPressed: _markAll,
                          icon: const Icon(LucideIcons.checkCheck, size: 18),
                          label: Text(tr('Mark all read', 'सबै पढियो')),
                        ),
                    ]),
                    const SizedBox(height: 18),
                    PageTitle(
                      lead: tr('Your', 'तपाईंका'),
                      mark: tr('notifications', 'सूचना'),
                      sub: unread > 0
                          ? tr('$unread unread', '${trNum(unread)} नपढिएका')
                          : tr('You’re all caught up', 'सबै पढिसकिएको'),
                    ),
                    const SizedBox(height: 18),
                    Wrap(spacing: 8, runSpacing: 8, children: [
                      for (final (id, label) in filters)
                        BubbleChip(label, selected: _filter == id, onTap: () => setState(() => _filter = id)),
                      BubbleChip(
                        tr('Unread', 'नपढिएका'),
                        icon: _unreadOnly ? LucideIcons.check : LucideIcons.mailOpen,
                        soft: !_unreadOnly,
                        selected: _unreadOnly,
                        onTap: () => setState(() => _unreadOnly = !_unreadOnly),
                      ),
                    ]),
                    const SizedBox(height: 18),
                    if (_store.loading && !_store.loaded)
                      const SkeletonList(count: 3)
                    else if (_store.error != null && !_store.loaded)
                      RcPaper(tape: null, child: ErrorView(error: _store.error!, onRetry: _store.refresh))
                    else if (list.isEmpty)
                      RcPaper(
                        tape: null,
                        padding: const EdgeInsets.fromLTRB(20, 26, 20, 26),
                        child: Column(children: [
                          Image.asset('assets/characters/sleep.png', width: 120, height: 120),
                          const SizedBox(height: 8),
                          RcSay(
                            child: Column(children: [
                              Text(tr('Nothing here yet', 'कुनै सूचना छैन'), textAlign: TextAlign.center, style: rcHand(size: 19)),
                              const SizedBox(height: 4),
                              Text(
                                tr('New vacancy matches, quizzes and deadline reminders will show up here.',
                                    'नयाँ विज्ञापन, क्विज र म्यादका सूचना यहाँ देखिनेछन्।'),
                                textAlign: TextAlign.center,
                                style: const TextStyle(fontSize: 13.5, color: Color(0xFF475569)),
                              ),
                            ]),
                          ),
                        ]),
                      )
                    else
                      for (final n in list) ...[
                        _NotificationCard(
                          n: n,
                          onTap: () => _store.markRead(n),
                          onDismiss: () => _dismiss(n),
                          onVacancy: n.vacancyId == null ? null : () => _openVacancy(n),
                          onQuiz: n.isQuiz && n.quizSetId != null ? () => _openQuiz(n) : null,
                        ),
                        const SizedBox(height: 10),
                      ],
                    const SizedBox(height: 14),
                    Text(
                      tr('Only career-relevant alerts. Your personal information is never shared.',
                          'तपाईंको व्यक्तिगत जानकारी कसैलाई साझा गरिँदैन।'),
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 12.5, color: Brand.inkFaint),
                    ),
                  ],
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

class _NotificationCard extends StatelessWidget {
  const _NotificationCard({required this.n, required this.onTap, required this.onDismiss, this.onVacancy, this.onQuiz});
  final InAppNotification n;
  final VoidCallback onTap;
  final VoidCallback onDismiss;
  final VoidCallback? onVacancy;
  final VoidCallback? onQuiz;

  @override
  Widget build(BuildContext context) {
    final (icon, bg, fg) = n.isJob
        ? (LucideIcons.briefcase, Brand.tileMint, const Color(0xFF12803F))
        : n.isDeadline
            ? (LucideIcons.clock, Brand.tilePeach, const Color(0xFFC2410C))
            : n.isQuiz
                ? (LucideIcons.award, Brand.tileLav, const Color(0xFFBE185D))
                : (LucideIcons.megaphone, Brand.tileBlue, const Color(0xFF2563A8));
    final np = AppLang.instance.np;
    final title = np && n.titleNp != null ? n.titleNp! : n.title;
    final msg = np && n.messageNp != null ? n.messageNp! : n.message;
    return Container(
      decoration: softCard(color: n.isRead ? Colors.white : const Color(0xFFF0F8FF), radius: 22),
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          borderRadius: BorderRadius.circular(22),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 14, 6, 12),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(14)),
                child: Icon(icon, size: 20, color: fg),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Expanded(
                      child: Text(title,
                          style: TextStyle(
                              fontSize: 14.5, height: 1.3, color: Brand.ink, fontWeight: n.isRead ? FontWeight.w500 : FontWeight.w700)),
                    ),
                    if (!n.isRead)
                      Container(
                        margin: const EdgeInsets.only(top: 5, left: 6),
                        width: 9,
                        height: 9,
                        decoration: const BoxDecoration(color: Brand.sky500, shape: BoxShape.circle),
                      ),
                  ]),
                  if (msg.isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text(msg, style: const TextStyle(fontSize: 13.5, height: 1.4, color: Color(0xFF475569))),
                  ],
                  const SizedBox(height: 6),
                  Wrap(spacing: 12, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
                    if (n.createdAt != null)
                      Text(formatDay(n.createdAt!.toLocal(), withYear: true), style: const TextStyle(fontSize: 12, color: Brand.inkFaint)),
                    if (n.priority == 'urgent')
                      Text(tr('Urgent', 'जरुरी'), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFFE11D48))),
                    if (onVacancy != null) _Link(tr('View vacancy', 'विज्ञापन हेर्नुहोस्'), onVacancy!),
                    if (onQuiz != null) _Link(tr('Open quiz', 'क्विज खोल्नुहोस्'), onQuiz!),
                  ]),
                ]),
              ),
              IconButton(
                tooltip: tr('Dismiss', 'हटाउनुहोस्'),
                onPressed: onDismiss,
                icon: const Icon(LucideIcons.x, size: 18, color: Brand.inkFaint),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

class _Link extends StatelessWidget {
  const _Link(this.label, this.onTap);
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Brand.ink)),
            const Icon(LucideIcons.chevronRight, size: 15, color: Brand.ink),
          ]),
        ),
      );
}
