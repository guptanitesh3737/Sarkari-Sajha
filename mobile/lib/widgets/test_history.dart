import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import '../screens/quiz_take_screen.dart';
import '../services/attempts.dart';
import '../theme.dart';

const _green = Color(0xFF027A48);
const _red = Color(0xFFB42318);

String _duration(int s) => s >= 60 ? '${s ~/ 60}m ${s % 60}s' : '${s}s';

String _date(DateTime? d) {
  if (d == null) return '';
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  final hh = d.hour.toString().padLeft(2, '0'), mm = d.minute.toString().padLeft(2, '0');
  return '${d.day} ${m[d.month - 1]} ${d.year}, $hh:$mm';
}

Color _tone(int pct) => pct >= 70
    ? _green
    : pct >= 40
        ? Brand.amber
        : _red;

void _reattempt(BuildContext context, String setId) =>
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => QuizTakeScreen.byId(setId)));

/// Profile tab: totals and the latest attempts, with a link to the full history.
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
        final c = list.fold(0, (n, a) => n + a.correct), w = list.fold(0, (n, a) => n + a.wrong);
        final acc = c + w == 0 ? 0 : (c * 100 / (c + w)).round();
        final best = list.isEmpty ? 0 : list.map((a) => a.percentage).reduce((a, b) => a > b ? a : b);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.only(left: 4, bottom: 8),
              child: Row(children: [
                const Text('MY TEST HISTORY',
                    style: TextStyle(fontSize: 11.5, letterSpacing: 1, fontWeight: FontWeight.w700, color: Brand.sky500)),
                const Spacer(),
                if (list.length > 3)
                  GestureDetector(
                    onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const TestHistoryScreen())),
                    child: Text('See all ${list.length}',
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Brand.accentInk)),
                  ),
              ]),
            ),
            if (store.loading && !store.loaded)
              const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator()))
            else if (store.error != null && list.isEmpty)
              _Empty(text: 'Could not load your tests.', action: ('Retry', store.refresh))
            else if (list.isEmpty)
              const _Empty(text: 'No tests yet. Every mock test, past paper and practice set you submit is saved here with its full result.')
            else ...[
              Row(children: [
                _Stat('Tests taken', '${list.length}'),
                const SizedBox(width: 8),
                _Stat('Accuracy', '$acc%'),
                const SizedBox(width: 8),
                _Stat('Best score', '$best%'),
              ]),
              const SizedBox(height: 10),
              for (final a in list.take(3)) ...[AttemptCard(attempt: a), const SizedBox(height: 8)],
            ],
          ],
        );
      },
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat(this.label, this.value);
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Expanded(
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), boxShadow: Brand.softShadow),
          child: Column(children: [
            Text(value, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Brand.ink)),
            Text(label, style: const TextStyle(fontSize: 11.5, color: Brand.inkSoft)),
          ]),
        ),
      );
}

class _Empty extends StatelessWidget {
  const _Empty({required this.text, this.action});
  final String text;
  final (String, Future<void> Function())? action;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: Brand.border)),
        child: Column(children: [
          Text(text, textAlign: TextAlign.center, style: const TextStyle(color: Brand.inkSoft, fontSize: 13, height: 1.4)),
          if (action != null) TextButton(onPressed: action!.$2, child: Text(action!.$1)),
        ]),
      );
}

/// One attempt with every number that was saved, and a Reattempt button.
class AttemptCard extends StatelessWidget {
  const AttemptCard({super.key, required this.attempt, this.attemptNo});
  final QuizAttemptSummary attempt;
  final int? attemptNo;

  @override
  Widget build(BuildContext context) {
    final a = attempt;
    final chips = [
      ('Score', '${a.score % 1 == 0 ? a.score.toInt() : a.score.toStringAsFixed(1)}/${a.totalQuestions}', Brand.ink),
      ('Accuracy', '${a.accuracy}%', Brand.ink),
      ('Correct', '${a.correct}', _green),
      ('Wrong', '${a.wrong}', _red),
      ('Skipped', '${a.skipped}', Brand.inkSoft),
      ('Negative', '−${a.negativeMarks % 1 == 0 ? a.negativeMarks.toInt() : a.negativeMarks}', _red),
      ('Time', _duration(a.timeTakenSeconds), Brand.ink),
      ('Result', a.passed ? 'Passed' : 'Not passed', a.passed ? _green : Brand.inkSoft),
    ];
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: Brand.border)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      [if (a.examName != null && a.examName!.isNotEmpty) a.examName!, a.kindLabel, if (attemptNo != null) 'Attempt $attemptNo']
                          .join(' · '),
                      style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Brand.sky500),
                    ),
                    const SizedBox(height: 2),
                    Text(a.title,
                        style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.25)),
                    Text(_date(a.attemptedAt), style: const TextStyle(fontSize: 12, color: Brand.inkSoft)),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(color: _tone(a.percentage).withValues(alpha: 0.1), borderRadius: BorderRadius.circular(99)),
                child: Text('${a.percentage}%',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: _tone(a.percentage))),
              ),
            ],
          ),
          const SizedBox(height: 10),
          LayoutBuilder(builder: (context, c) {
            final w = (c.maxWidth - 3 * 6) / 4;
            return Wrap(spacing: 6, runSpacing: 6, children: [
              for (final (l, v, color) in chips)
                Container(
                  width: w,
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                  decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(10)),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(l, style: const TextStyle(fontSize: 10.5, color: Brand.inkSoft)),
                    Text(v,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: color)),
                  ]),
                ),
            ]);
          }),
          const SizedBox(height: 10),
          Align(
            alignment: Alignment.centerRight,
            child: OutlinedButton.icon(
              onPressed: () => _reattempt(context, a.quizSetId),
              icon: const Icon(Icons.replay_rounded, size: 18),
              label: const Text('Reattempt'),
            ),
          ),
        ],
      ),
    );
  }
}

/// Every saved attempt, newest first.
class TestHistoryScreen extends StatelessWidget {
  const TestHistoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final store = AttemptStore.instance;
    return Scaffold(
      appBar: AppBar(title: const Text('My test history')),
      body: ListenableBuilder(
        listenable: store,
        builder: (context, _) {
          final list = store.attempts;
          // attempt number within each set, oldest = 1
          final no = <String, int>{}, seen = <String, int>{};
          for (final a in list.reversed) {
            seen[a.quizSetId] = (seen[a.quizSetId] ?? 0) + 1;
            no[a.id] = seen[a.quizSetId]!;
          }
          return RefreshIndicator(
            onRefresh: store.refresh,
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
              itemCount: list.length,
              separatorBuilder: (_, _) => const SizedBox(height: 8),
              itemBuilder: (context, i) => AttemptCard(attempt: list[i], attemptNo: no[list[i].id]),
            ),
          );
        },
      ),
    );
  }
}
