import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/quiz.dart';
import '../screens/quiz_take_screen.dart';
import '../services/attempts.dart';
import '../theme.dart';
import 'report_card.dart';

String _duration(int s) => s >= 60 ? '${s ~/ 60}m ${s % 60}s' : '${s}s';

String _num(double v) => v % 1 == 0 ? v.toInt().toString() : v.toStringAsFixed(1);

String _date(DateTime? d, {bool time = true}) {
  if (d == null) return '';
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  final hh = d.hour.toString().padLeft(2, '0'), mm = d.minute.toString().padLeft(2, '0');
  return time ? '${d.day} ${m[d.month - 1]} ${d.year}, $hh:$mm' : '${d.day} ${m[d.month - 1]} ${d.year}';
}

/// "Today", "Yesterday", "3 days ago" or a date: easier to read than a timestamp.
String _when(DateTime? d) {
  if (d == null) return '';
  final now = DateTime.now();
  final days = DateTime(now.year, now.month, now.day).difference(DateTime(d.year, d.month, d.day)).inDays;
  if (days <= 0) return tr('Today', 'आज');
  if (days == 1) return tr('Yesterday', 'हिजो');
  if (days < 7) return '$days days ago';
  return _date(d, time: false);
}

void _reattempt(BuildContext context, String setId) =>
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => QuizTakeScreen.byId(setId)));

/// Attempt number of each attempt within its set (oldest = 1). [list] is newest first.
Map<String, int> attemptNumbers(List<QuizAttemptSummary> list) {
  final no = <String, int>{}, seen = <String, int>{};
  for (final a in list.reversed) {
    seen[a.quizSetId] = (seen[a.quizSetId] ?? 0) + 1;
    no[a.id] = seen[a.quizSetId]!;
  }
  return no;
}

/// Profile tab: "Your tests", the latest three attempts, with a link to the full history.
/// Shows nothing until there is at least one attempt (the progress card above covers
/// loading, errors and the empty state).
class TestHistorySection extends StatelessWidget {
  const TestHistorySection({super.key});

  @override
  Widget build(BuildContext context) {
    final store = AttemptStore.instance;
    store.ensureLoaded();
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final list = store.attempts;
        if (list.isEmpty) return const SizedBox.shrink();
        final no = attemptNumbers(list);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            RcHeading(
              tr('Your tests', 'तपाईंका परीक्षा'),
              trailing: list.length > 3
                  ? TextButton(
                      onPressed: () =>
                          Navigator.of(context).push(MaterialPageRoute(builder: (_) => const TestHistoryScreen())),
                      child: Text(tr('See all ${list.length}', 'सबै ${trNum(list.length)} हेर्नुहोस्')),
                    )
                  : null,
            ),
            for (final a in list.take(3)) ...[AttemptCard(attempt: a, attemptNo: no[a.id]), const SizedBox(height: 12)],
          ],
        );
      },
    );
  }
}

/// One attempt as a small report card: score stamp, right/wrong/left chips, time,
/// "Try again", and every saved number behind a tap.
class AttemptCard extends StatelessWidget {
  const AttemptCard({super.key, required this.attempt, this.attemptNo});
  final QuizAttemptSummary attempt;
  final int? attemptNo;

  @override
  Widget build(BuildContext context) {
    final a = attempt;
    final eyebrow = [
      if (a.examName != null && a.examName!.isNotEmpty) a.examName!,
      a.kindLabel,
    ].join(' · ');
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(Radii.card),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => showAttemptDetails(context, a, attemptNo: attemptNo),
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(Radii.card),
            border: Border.all(color: Brand.border),
          ),
          padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(padding: const EdgeInsets.only(top: 2), child: ScoreStamp(pct: a.percentage, size: 58)),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          eyebrow,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Brand.sky500),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          a.title,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.25),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          [_when(a.attemptedAt), if (attemptNo != null && attemptNo! > 1) tr('Try $attemptNo', '${trNum(attemptNo!)}औं प्रयास')]
                              .where((s) => s.isNotEmpty)
                              .join(' · '),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 12, color: Brand.inkSoft),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  _Chip(LucideIcons.check, '${a.correct}', rcGood, Brand.greenBg),
                  _Chip(LucideIcons.x, '${a.wrong}', rcLow, Brand.redBg),
                  _Chip(LucideIcons.minus, '${a.skipped}', Brand.grey, Brand.greyBg),
                  _Chip(LucideIcons.clock, _duration(a.timeTakenSeconds), Brand.ink, Brand.sky50),
                  if (a.passed) _Chip(LucideIcons.trophy, tr('Passed', 'उत्तीर्ण'), rcGood, Brand.greenBg),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      tr('Tap for details', 'विवरणका लागि थिच्नुहोस्'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12.5, color: Brand.inkFaint),
                    ),
                  ),
                  FilledButton.icon(
                    style: FilledButton.styleFrom(minimumSize: const Size(0, 44), padding: const EdgeInsets.symmetric(horizontal: 16)),
                    onPressed: () => _reattempt(context, a.quizSetId),
                    icon: const Icon(LucideIcons.rotateCcw, size: 18),
                    label: Text(tr('Try again', 'फेरि दिनुहोस्')),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip(this.icon, this.text, this.fg, this.bg);
  final IconData icon;
  final String text;
  final Color fg;
  final Color bg;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(Radii.pill)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 15, color: fg),
          const SizedBox(width: 4),
          Text(text, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: fg)),
        ]),
      );
}

/// Bottom sheet with every number saved for an attempt.
Future<void> showAttemptDetails(BuildContext context, QuizAttemptSummary a, {int? attemptNo}) {
  final (pose, line) = coachLine(a.correct, a.correct + a.wrong);
  final facts = [
    (tr('Marks', 'अंक'), '${_num(a.score)} / ${a.totalQuestions}', Brand.ink),
    (tr('Score', 'प्रतिशत'), '${a.percentage}%', rcTone(a.percentage)),
    (tr('Right of answered', 'उत्तर दिएकामा सही'), '${a.accuracy}%', rcTone(a.accuracy)),
    (tr('Minus marks', 'ऋणात्मक अंक'), a.negativeMarks == 0 ? '0' : '−${_num(a.negativeMarks)}', a.negativeMarks == 0 ? Brand.ink : rcLow),
    (tr('Time taken', 'लागेको समय'), _duration(a.timeTakenSeconds), Brand.ink),
    (tr('Result', 'नतिजा'), a.passed ? tr('Passed', 'उत्तीर्ण') : tr('Not passed', 'अनुत्तीर्ण'), a.passed ? rcGood : Brand.inkSoft),
  ];
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (ctx) => SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(ctx).height * 0.88),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(
                      [
                        if (a.examName != null && a.examName!.isNotEmpty) a.examName!,
                        a.kindLabel,
                        if (attemptNo != null) tr('Attempt $attemptNo', '${trNum(attemptNo)}औं प्रयास'),
                      ].join(' · '),
                      style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Brand.sky500),
                    ),
                    const SizedBox(height: 4),
                    Text(a.title,
                        style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.2)),
                    const SizedBox(height: 4),
                    Text(_date(a.attemptedAt), style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft)),
                  ]),
                ),
                const SizedBox(width: 12),
                ScoreStamp(pct: a.percentage, size: 70),
              ]),
              const SizedBox(height: 18),
              Coach(pose: pose, text: line),
              const SizedBox(height: 18),
              AnswerStrip(correct: a.correct, wrong: a.wrong, skipped: a.skipped),
              const SizedBox(height: 14),
              LayoutBuilder(builder: (context, c) {
                final w = (c.maxWidth - 8) / 2;
                return Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final (label, value, color) in facts)
                    Container(
                      width: w,
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(Radii.md)),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 12, color: Brand.inkSoft)),
                        const SizedBox(height: 2),
                        Text(value,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: color)),
                      ]),
                    ),
                ]);
              }),
              const SizedBox(height: 18),
              FilledButton.icon(
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(50)),
                onPressed: () {
                  Navigator.pop(ctx);
                  _reattempt(context, a.quizSetId);
                },
                icon: const Icon(LucideIcons.rotateCcw, size: 18),
                label: Text(tr('Try again', 'फेरि दिनुहोस्')),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

/// Every saved attempt, newest first.
class TestHistoryScreen extends StatelessWidget {
  const TestHistoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final store = AttemptStore.instance;
    return Scaffold(
      appBar: AppBar(title: Text(tr('Your tests', 'तपाईंका परीक्षा'))),
      body: ListenableBuilder(
        listenable: store,
        builder: (context, _) {
          final list = store.attempts;
          final no = attemptNumbers(list);
          final c = list.fold(0, (n, a) => n + a.correct);
          final w = list.fold(0, (n, a) => n + a.wrong);
          final s = list.fold(0, (n, a) => n + a.skipped);
          return RefreshIndicator(
            onRefresh: store.refresh,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
              children: [
                if (list.isEmpty)
                  Padding(
                    padding: const EdgeInsets.all(32),
                    child: Text(
                      tr('No tests yet. Every test you submit is saved here with its full result.', 'अहिलेसम्म कुनै परीक्षा छैन। बुझाएका हरेक परीक्षा यहाँ पूरा नतिजासहित रहन्छन्।'),
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Brand.inkSoft, height: 1.4),
                    ),
                  )
                else ...[
                  RcPaper(
                    tape: null,
                    padding: const EdgeInsets.all(16),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(
                        '${list.length} ${list.length == 1 ? 'test' : 'tests'} so far',
                        style: rcHand(size: 19),
                      ),
                      const SizedBox(height: 12),
                      AnswerStrip(correct: c, wrong: w, skipped: s, compact: true),
                    ]),
                  ),
                  const SizedBox(height: 16),
                  for (final a in list) ...[AttemptCard(attempt: a, attemptNo: no[a.id]), const SizedBox(height: 12)],
                ],
              ],
            ),
          );
        },
      ),
    );
  }
}
