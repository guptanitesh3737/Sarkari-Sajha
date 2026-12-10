import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/quiz.dart';
import '../models/quiz_exam.dart';
import '../screens/home_shell.dart';
import '../screens/quiz_exam_screen.dart';
import '../services/api.dart';
import '../services/attempts.dart';
import '../theme.dart';
import 'exam_art.dart';
import 'report_card.dart';

/// "My progress" on the Profile tab: the app's version of the website Dashboard's
/// Overview + Preparation report card.
class ProfileProgress extends StatefulWidget {
  const ProfileProgress({super.key});

  @override
  State<ProfileProgress> createState() => _ProfileProgressState();
}

class _ProfileProgressState extends State<ProfileProgress> {
  /// Question-bank exams, for "sets done" per exam. Null while loading or if it failed
  /// (then each exam shows tests + best marks only).
  List<QuizExam>? _exams;

  @override
  void initState() {
    super.initState();
    AttemptStore.instance.ensureLoaded();
    Api.instance.quizSets().then((sets) {
      if (mounted) setState(() => _exams = QuizExam.group(sets));
    }, onError: (_) {});
  }

  @override
  Widget build(BuildContext context) {
    final store = AttemptStore.instance;
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final list = store.attempts;
        Widget body;
        if (store.loading && !store.loaded) {
          body = const Padding(padding: EdgeInsets.all(28), child: Center(child: CircularProgressIndicator()));
        } else if (store.error != null && list.isEmpty) {
          body = RcPaper(
            tape: null,
            child: Coach(
              pose: 'think',
              text: tr('I could not load your tests.', 'तपाईंका परीक्षा लोड गर्न सकिनँ।'),
              action: OutlinedButton.icon(
                onPressed: store.refresh,
                icon: const Icon(LucideIcons.refreshCw, size: 18),
                label: Text(tr('Try again', 'फेरि प्रयास गर्नुहोस्')),
              ),
            ),
          );
        } else if (list.isEmpty) {
          body = RcPaper(
            tape: null,
            child: Coach(
              pose: 'wave',
              text: coachLine(0, 0).$2,
              action: FilledButton.icon(
                style: FilledButton.styleFrom(minimumSize: const Size(0, 44)),
                onPressed: () => HomeShell.goTo(context, HomeShell.quiz),
                icon: const Icon(LucideIcons.play, size: 20),
                label: Text(tr('Start a test', 'परीक्षा सुरु गर्नुहोस्')),
              ),
            ),
          );
        } else {
          body = _Report(list: list, exams: _exams);
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [RcHeading(tr('My progress', 'मेरो प्रगति')), body],
        );
      },
    );
  }
}

class _Report extends StatelessWidget {
  const _Report({required this.list, required this.exams});
  final List<QuizAttemptSummary> list;
  final List<QuizExam>? exams;

  /// The subject with the lowest share right (at least 5 answered, under 70%).
  static String? _weak(List<QuizAttemptSummary> list) {
    final by = <String, (int, int)>{};
    for (final a in list) {
      final s = a.subjectName;
      if (s == null || s.trim().isEmpty) continue;
      final p = by[s] ?? (0, 0);
      by[s] = (p.$1 + a.correct, p.$2 + a.correct + a.wrong);
    }
    String? weak;
    var low = 70.0;
    by.forEach((s, v) {
      if (v.$2 < 5) return;
      final acc = v.$1 * 100 / v.$2;
      if (acc < low) {
        low = acc;
        weak = s;
      }
    });
    return weak;
  }

  /// Days in a row with at least one test, ending today (or yesterday).
  static int _streak(Set<String> days) {
    String k(DateTime d) => '${d.year}-${d.month}-${d.day}';
    var d = DateTime.now();
    if (!days.contains(k(d))) d = d.subtract(const Duration(days: 1));
    var n = 0;
    while (days.contains(k(d))) {
      n++;
      d = d.subtract(const Duration(days: 1));
    }
    return n;
  }

  @override
  Widget build(BuildContext context) {
    final c = list.fold(0, (n, a) => n + a.correct);
    final w = list.fold(0, (n, a) => n + a.wrong);
    final s = list.fold(0, (n, a) => n + a.skipped);
    final acc = c + w == 0 ? 0 : (c * 100 / (c + w)).round();
    final best = list.map((a) => a.percentage).reduce((a, b) => a > b ? a : b);
    final (pose, line) = coachLine(c, c + w, weak: _weak(list));
    final dates = list.map((a) => a.attemptedAt).whereType<DateTime>().toList();
    final streak = _streak({for (final d in dates) '${d.year}-${d.month}-${d.day}'});

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Coach + big accuracy ring.
        RcPaper(
          tape: const Color(0xFFBFE3C8),
          padding: const EdgeInsets.fromLTRB(16, 22, 16, 18),
          child: Column(children: [
            SketchRing(
              value: acc,
              size: 150,
              stroke: 12,
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Text('$acc%', style: rcBig(38, color: rcTone(acc))),
                const SizedBox(height: 4),
                const Text('right', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Brand.inkSoft)),
              ]),
            ),
            const SizedBox(height: 16),
            Coach(pose: pose, text: line),
          ]),
        ),
        const SizedBox(height: 14),
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(
            child: RcTile(
              color: Brand.tileLav,
              top: Image.asset('assets/illustrations/book.png', height: 52, errorBuilder: (_, _, _) => const Icon(LucideIcons.bookOpen, size: 36)),
              value: '${list.length}',
              label: tr(list.length == 1 ? 'Test taken' : 'Tests taken', 'दिएका परीक्षा'),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: RcTile(
              color: Brand.tileBlue,
              top: Image.asset('assets/illustrations/trophy.png', height: 52, errorBuilder: (_, _, _) => const Icon(LucideIcons.trophy, size: 36)),
              value: '$best%',
              label: tr('Best marks', 'उच्च अंक'),
            ),
          ),
        ]),
        const SizedBox(height: 12),
        // Streak tile with the last seven days.
        Container(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
          decoration: BoxDecoration(color: Brand.tilePeach, borderRadius: BorderRadius.circular(24)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              const Icon(LucideIcons.flame, color: rcOrange, size: 30),
              const SizedBox(width: 6),
              Text('$streak', style: rcBig(30)),
              const SizedBox(width: 6),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 3),
                  child: Text(
                    streak == 1 ? 'day in a row' : 'days in a row',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: Brand.inkSoft),
                  ),
                ),
              ),
            ]),
            const SizedBox(height: 12),
            WeekDots(days: dates),
          ]),
        ),
        const SizedBox(height: 12),
        // Every answer, as one strip.
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: Brand.softShadow),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(tr('All your answers', 'तपाईंका सबै उत्तर'), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: Brand.ink)),
            const SizedBox(height: 12),
            AnswerStrip(correct: c, wrong: w, skipped: s),
          ]),
        ),
        ..._examSection(context),
      ],
    );
  }

  List<Widget> _examSection(BuildContext context) {
    // Group attempts by exam (bank exams by slug, others by name).
    final groups = <String, List<QuizAttemptSummary>>{};
    for (final a in list) {
      final key = a.examProfile ?? a.examName;
      if (key == null || key.isEmpty) continue;
      groups.putIfAbsent(key, () => []).add(a);
    }
    if (groups.isEmpty) return const [];
    final byslug = {for (final e in exams ?? const <QuizExam>[]) e.slug: e};
    final keys = groups.keys.toList()..sort((a, b) => groups[b]!.length.compareTo(groups[a]!.length));
    return [
      const SizedBox(height: 22),
      RcHeading(tr('Your exams', 'तपाईंका परीक्षा')),
      for (final (i, k) in keys.indexed) ...[
        _ExamCard(attempts: groups[k]!, exam: byslug[k], slug: groups[k]!.first.examProfile, tint: examTint(i)),
        const SizedBox(height: 10),
      ],
    ];
  }
}

class _ExamCard extends StatelessWidget {
  const _ExamCard({required this.attempts, required this.exam, required this.slug, required this.tint});
  final List<QuizAttemptSummary> attempts;
  final QuizExam? exam;
  final String? slug;
  final Color tint;

  int _total(QuizExam e) => e.papers.fold(
      0, (n, p) => n + p.pastPapers.length + p.pyqs.length + p.mocks.length + p.subjects.length + p.topics.length);

  @override
  Widget build(BuildContext context) {
    final e = exam;
    final name = e?.shortName ?? attempts.first.examName ?? slug ?? 'Exam';
    final best = attempts.map((a) => a.percentage).reduce((a, b) => a > b ? a : b);
    final done = {for (final a in attempts) a.quizSetId}.length;
    final total = e == null ? 0 : _total(e);
    final pct = total == 0 ? 0 : (done * 100 / total).round().clamp(0, 100);
    final art = e?.imageAsset ?? (slug == null ? null : 'assets/exams/$slug.png');

    return Material(
      color: tint,
      borderRadius: BorderRadius.circular(24),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: e == null
            ? null
            : () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => QuizExamScreen(exam: e, tint: tint))),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 12, 14, 12),
          child: Row(children: [
            if (art != null) ExamArt(asset: art, size: 64) else const SizedBox(width: 4),
            const SizedBox(width: 10),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.2)),
                const SizedBox(height: 4),
                Text(
                  total > 0
                      ? '$done of $total sets done'
                      : '${attempts.length} ${attempts.length == 1 ? 'test' : 'tests'}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 13, color: Brand.inkSoft),
                ),
                const SizedBox(height: 2),
                Text.rich(
                  TextSpan(children: [
                    TextSpan(text: tr('Best ', 'उच्च ')),
                    TextSpan(text: '$best%', style: TextStyle(fontWeight: FontWeight.w800, color: rcTone(best))),
                    if (total > 0) TextSpan(text: tr(' · ${attempts.length} ${attempts.length == 1 ? 'test' : 'tests'}', ' · ${trNum(attempts.length)} परीक्षा')),
                  ]),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 13, color: Brand.inkSoft),
                ),
              ]),
            ),
            const SizedBox(width: 8),
            if (total > 0)
              SketchRing(
                value: pct,
                size: 60,
                stroke: 6,
                color: Brand.ink,
                child: Text('$pct%', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: Brand.ink)),
              )
            else
              ScoreStamp(pct: best, size: 54),
          ]),
        ),
      ),
    );
  }
}
