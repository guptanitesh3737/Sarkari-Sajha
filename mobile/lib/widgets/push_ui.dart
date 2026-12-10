import 'dart:async';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/quiz_exam.dart';
import '../screens/home_shell.dart';
import '../screens/notifications_screen.dart';
import '../screens/quiz_exam_screen.dart';
import '../screens/vacancy_detail_screen.dart';
import '../services/api.dart';
import '../services/auth.dart';
import '../services/push.dart';
import '../theme.dart';
import 'bubbles.dart';
import 'sky.dart';

/// Opens the screen a notification points at, and shows foreground messages as an in-app banner.
class PushRouter {
  PushRouter._();
  static StreamSubscription<PushTap>? _taps, _fg;

  /// Call once the shell is on screen.
  static Future<void> start() async {
    final push = PushService.instance;
    await push.start();
    _taps ??= push.taps.listen((t) => open(t.route));
    _fg ??= push.foreground.listen(_banner);
    final first = push.takeInitialTap();
    if (first != null) open(first.route);
  }

  static void _banner(PushTap t) {
    final ctx = HomeShell.liveContext;
    if (ctx == null || t.title == null) return;
    ScaffoldMessenger.of(ctx)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        behavior: SnackBarBehavior.floating,
        duration: const Duration(seconds: 6),
        margin: const EdgeInsets.fromLTRB(12, 0, 12, 90),
        content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t.title!, style: const TextStyle(fontWeight: FontWeight.w700)),
          if (t.body != null) Text(t.body!, maxLines: 2, overflow: TextOverflow.ellipsis),
        ]),
        action: SnackBarAction(label: tr('Open', 'खोल्नुहोस्'), onPressed: () => open(t.route)),
      ));
  }

  /// `/vacancy/<id>`, `/quiz/exam/<slug>`, `/quiz`, `/announcements`, `/notifications`.
  static Future<void> open(String route) async {
    final ctx = HomeShell.liveContext;
    if (ctx == null) return;
    final nav = Navigator.of(ctx);
    final parts = route.split('/').where((s) => s.isNotEmpty).toList();
    Future<void> push(Widget w) => nav.push(MaterialPageRoute(builder: (_) => w));
    switch (parts) {
      case ['vacancy', final id] || ['vacancies', final id]:
        await push(VacancyDetailScreen(idOrSlug: Uri.decodeComponent(id)));
      case ['quiz', 'exam', final slug]:
        HomeShell.goTo(ctx, HomeShell.quiz);
        try {
          final exams = QuizExam.group(await Api.instance.quizSets()).where((e) => topicSafe(e.slug) == slug);
          if (exams.isNotEmpty) await push(QuizExamScreen(exam: exams.first));
        } catch (_) {
          // The Quiz tab is open; good enough offline.
        }
      case ['quiz', ...]:
        HomeShell.goTo(ctx, HomeShell.quiz);
      case ['announcements', ...]:
        HomeShell.goTo(ctx, HomeShell.vacancies);
      default:
        await push(const NotificationsScreen());
    }
  }
}

/// A friendly card before Android's permission dialog (never on a cold, empty screen).
class PushPromptCard extends StatelessWidget {
  const PushPromptCard({super.key, this.padding = const EdgeInsets.fromLTRB(16, 10, 16, 0)});
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: PushService.instance,
        builder: (context, _) {
          final push = PushService.instance;
          return AnimatedSize(
            duration: const Duration(milliseconds: 220),
            alignment: Alignment.topCenter,
            child: !push.shouldPrompt
                ? const SizedBox(width: double.infinity)
                : Padding(
                    padding: padding,
                    child: Container(
                      padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
                      decoration: softCard(color: Brand.sky100, radius: 20),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Container(
                            width: 36,
                            height: 36,
                            decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
                            child: const Icon(LucideIcons.bellRing, size: 18, color: Brand.ink),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(tr('Never miss a vacancy', 'कुनै विज्ञापन नछुटोस्'),
                                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Brand.ink)),
                              const SizedBox(height: 2),
                              Text(
                                tr('Get a notification when new jobs or exam updates are published, and before saved jobs close.',
                                    'नयाँ जागिर वा परीक्षा सूचना आउँदा र सेभ गरेको जागिरको म्याद सकिनुअघि सूचना पाउनुहोस्।'),
                                style: const TextStyle(fontSize: 12.5, height: 1.4, color: Brand.inkSoft),
                              ),
                            ]),
                          ),
                        ]),
                        const SizedBox(height: 10),
                        Row(mainAxisAlignment: MainAxisAlignment.end, children: [
                          TextButton(onPressed: push.dismissPrompt, child: Text(tr('Not now', 'अहिले होइन'))),
                          const SizedBox(width: 4),
                          InkPill(
                            label: tr('Turn on', 'सक्रिय गर्नुहोस्'),
                            icon: LucideIcons.bell,
                            height: 40,
                            fontSize: 14,
                            onTap: () => _ask(context),
                          ),
                        ]),
                      ]),
                    ),
                  ),
          );
        },
      );
}

Future<void> _ask(BuildContext context) async {
  final push = PushService.instance;
  final before = push.askedBefore;
  final ok = await push.requestPermission();
  if (!context.mounted) return;
  if (ok) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('Notifications are on.', 'सूचना सक्रिय भयो।'))));
  } else if (before) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(tr('Notifications are blocked. Allow them for SarkariSajha in your phone\'s Settings → Apps → Notifications.',
          'सूचना बन्द छ। फोनको Settings → Apps → Notifications मा SarkariSajha लाई अनुमति दिनुहोस्।')),
    ));
  }
}

/// Profile → Notifications: what to be notified about.
class NotificationSettingsCard extends StatelessWidget {
  const NotificationSettingsCard({super.key});

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: Listenable.merge([PushService.instance, AuthService.instance]),
        builder: (context, _) {
          final push = PushService.instance;
          if (!push.available) return const SizedBox.shrink();
          final signedIn = AuthService.instance.isSignedIn;
          Widget toggle(IconData icon, String title, String sub, bool value, ValueChanged<bool> onChanged, {bool enabled = true}) =>
              SwitchListTile(
                value: value,
                onChanged: enabled ? onChanged : null,
                secondary: Icon(icon, size: 20, color: Brand.inkSoft),
                title: Text(title, style: const TextStyle(fontSize: 15, color: Brand.ink)),
                subtitle: Text(sub, style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft)),
              );
          return RowGroup(
            label: tr('Notifications', 'सूचनाहरू'),
            children: [
              if (!push.allowed)
                ListTile(
                  leading: const Icon(LucideIcons.bellOff, size: 20, color: Brand.amber),
                  title: Text(tr('Notifications are off', 'सूचना बन्द छ'), style: const TextStyle(fontSize: 15, color: Brand.ink)),
                  subtitle: Text(tr('Allow them to get the alerts below.', 'तलका सूचना पाउन अनुमति दिनुहोस्।'),
                      style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft)),
                  trailing: TextButton(onPressed: () => _ask(context), child: Text(tr('Turn on', 'सक्रिय गर्नुहोस्'))),
                ),
              toggle(LucideIcons.briefcase, tr('New jobs', 'नयाँ जागिर'), tr('When a new vacancy is published', 'नयाँ विज्ञापन प्रकाशित हुँदा'),
                  push.newJobs, (v) => push.setPrefs(jobs: v)),
              toggle(LucideIcons.graduationCap, tr('Exam updates', 'परीक्षा अपडेट'),
                  tr('New practice sets and exams, including your target exam', 'नयाँ अभ्यास सेट र परीक्षा, तपाईंको लक्षित परीक्षा सहित'),
                  push.examUpdates, (v) => push.setPrefs(exams: v)),
              toggle(
                LucideIcons.alarmClock,
                tr('Deadline reminders', 'म्याद सम्झना'),
                signedIn
                    ? tr('Before jobs you saved stop taking applications', 'सेभ गरेका जागिरको म्याद सकिनुअघि')
                    : tr('Sign in and save jobs to get these', 'यो पाउन साइन इन गरी जागिर सेभ गर्नुहोस्'),
                push.reminders,
                (v) => push.setPrefs(deadlineReminders: v),
                enabled: signedIn,
              ),
            ],
          );
        },
      );
}
