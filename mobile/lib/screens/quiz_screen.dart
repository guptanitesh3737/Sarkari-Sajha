import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import '../models/quiz_exam.dart';
import '../services/api.dart';
import '../services/attempts.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/exam_art.dart';
import '../widgets/report_card.dart';
import '../widgets/sign_in_gate.dart';
import 'quiz_exam_screen.dart';
import 'quiz_take_screen.dart';
import '../widgets/app_icons.dart';


class QuizScreen extends StatefulWidget {
  const QuizScreen({super.key});

  @override
  State<QuizScreen> createState() => _QuizScreenState();
}

class _QuizData {
  _QuizData(this.daily, this.sets);
  final QuizBundle? daily;
  final List<QuizSet> sets;
}

class _QuizScreenState extends State<QuizScreen> {
  late Future<_QuizData> _future = _load();
  String? _category;

  Future<_QuizData> _load() async {
    AttemptStore.instance.ensureLoaded(); // ticks / "done" counts on the exam cards
    final results = await Future.wait([
      Api.instance.dailyQuiz().then<QuizBundle?>((b) => b).catchError((_) => null),
      Api.instance.quizSets(),
    ]);
    return _QuizData(results[0] as QuizBundle?, results[1] as List<QuizSet>);
  }

  Future<void> _refresh() async {
    AttemptStore.instance.refresh();
    final f = _load();
    setState(() => _future = f);
    await f.then((_) {}, onError: (_) {});
  }

  Future<void> _open(QuizSet s, {QuizBundle? bundle}) async {
    if (!await ensureSignedIn(context, artAsset: examArtFor(s)) || !mounted) return;
    Navigator.of(context).push(MaterialPageRoute(
      builder: (_) => bundle != null ? QuizTakeScreen(bundle: bundle) : QuizTakeScreen.byId(s.id),
    ));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: FutureBuilder<_QuizData>(
          future: _future,
          builder: (context, snap) {
            final loading = snap.connectionState != ConnectionState.done;
            final data = snap.data;
            final exams = QuizExam.group(data?.sets ?? const []);
            // Admin-made sets (and every set on API builds without the bank) keep the flat list.
            final others = (data?.sets ?? const <QuizSet>[]).where((s) => !s.isBank).toList();
            final categories = <String>{for (final s in others) if (s.category != null) s.category!}.toList()..sort();
            final sets = others.where((s) => _category == null || s.category == _category).toList();
            final daily = data?.daily;

            return RefreshIndicator(
              onRefresh: _refresh,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                children: [
                  const Text(
                    'Quiz',
                    style: TextStyle(fontSize: 28, fontWeight: FontWeight.w700, color: Brand.ink, letterSpacing: -0.5),
                  ),
                  const SizedBox(height: 2),
                  const Text(
                    'Old papers, mock tests and practice for each exam.',
                    style: TextStyle(fontSize: 13, color: Brand.inkSoft, height: 1.35),
                  ),
                  const SizedBox(height: 16),
                  if (loading)
                    for (var r = 0; r < 2; r++)
                      const Padding(
                        padding: EdgeInsets.only(bottom: 12),
                        child: SkeletonBox(height: 84, radius: Radii.card),
                      )
                  else if (snap.hasError)
                    ErrorView(error: snap.error!, onRetry: _refresh)
                  else ...[
                    if (daily != null && daily.questions.isNotEmpty) ...[
                      _DailyCard(bundle: daily, onStart: () => _open(daily.set, bundle: daily)),
                      const SizedBox(height: 20),
                    ],
                    if (exams.isNotEmpty) ...[
                      _BankBanner(exams: exams),
                      const SizedBox(height: 20),
                      const RcHeading('Pick your exam'),
                      _ExamGrid(exams: exams),
                      if (others.isNotEmpty) const SizedBox(height: 12),
                    ],
                    if (others.isNotEmpty || exams.isEmpty) ...[
                      Text(exams.isEmpty ? 'Practice sets' : 'Other quizzes',
                          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Brand.ink)),
                      const SizedBox(height: 10),
                      if (categories.length > 1)
                        SizedBox(
                          height: 40,
                          child: ListView(scrollDirection: Axis.horizontal, children: [
                            Padding(
                              padding: const EdgeInsets.only(right: 8),
                              child: ChoiceChip(
                                label: const Text('All'),
                                selected: _category == null,
                                onSelected: (_) => setState(() => _category = null),
                              ),
                            ),
                            for (final c in categories)
                              Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: ChoiceChip(
                                  label: Text(c),
                                  selected: _category == c,
                                  onSelected: (_) => setState(() => _category = c),
                                ),
                              ),
                          ]),
                        ),
                      const SizedBox(height: 8),
                      if (sets.isEmpty)
                        const MessageView(
                            icon: Glyph.question,
                            illustration: 'book',
                            character: 'think',
                            title: 'No practice sets yet',
                            message: 'New sets are added regularly.'),
                      for (final s in sets) ...[
                        _SetCard(set: s, onTap: () => _open(s)),
                        const SizedBox(height: 12),
                      ],
                    ],
                  ],
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

/// One plain card per exam.
class _ExamGrid extends StatelessWidget {
  const _ExamGrid({required this.exams});
  final List<QuizExam> exams;

  @override
  Widget build(BuildContext context) => Column(children: [
        for (final (i, e) in exams.indexed)
          Padding(padding: const EdgeInsets.only(bottom: 10), child: QuizExamCard(exam: e, tint: examTint(i))),
      ]);
}

class _DailyCard extends StatelessWidget {
  const _DailyCard({required this.bundle, required this.onStart});
  final QuizBundle bundle;
  final VoidCallback onStart;

  @override
  Widget build(BuildContext context) {
    final s = bundle.set;
    final chips = [
      (Glyph.question, '${bundle.questions.length} questions'),
      if (s.timeLimitMinutes != null) (Glyph.timer, '${s.timeLimitMinutes} min'),
      if (s.negativeMarkRate > 0) (Glyph.minusCircle, '−${s.negativeMarkRate} per wrong'),
    ];
    return RcPaper(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Pill("Today's quiz", fg: Brand.accentInk, bg: Brand.sky50, icon: Glyph.bolt),
              const SizedBox(height: 10),
              Text(s.title,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Brand.ink, fontSize: 17, fontWeight: FontWeight.w600, height: 1.25)),
            ]),
          ),
        ]),
        const SizedBox(height: 10),
        Wrap(spacing: 6, runSpacing: 6, children: [
          for (final (icon, t) in chips) Pill(t, icon: icon, fg: Brand.inkSoft, bg: Brand.greyBg),
        ]),
        const SizedBox(height: 14),
        FilledButton.icon(
          style: FilledButton.styleFrom(
            backgroundColor: Brand.ink,
            foregroundColor: Colors.white,
            minimumSize: const Size.fromHeight(48),
            textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
          ),
          onPressed: onStart,
          icon: const AppIcon(Glyph.play),
          label: const Text('Start daily quiz'),
        ),
      ]),
    );
  }
}

class _SetCard extends StatelessWidget {
  const _SetCard({required this.set, required this.onTap});
  final QuizSet set;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final s = set;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(color: Brand.sky100, borderRadius: BorderRadius.circular(16)),
              child: const AppIcon(Glyph.question, color: Brand.ink),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(s.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Brand.ink, height: 1.3)),
                const SizedBox(height: 4),
                Text(
                  [
                    if (s.totalQuestions > 0) '${s.totalQuestions} Qs',
                    if (s.timeLimitMinutes != null) '${s.timeLimitMinutes} min',
                    if (s.category != null) s.category!,
                  ].join(' · '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Brand.inkSoft, fontSize: 13),
                ),
              ]),
            ),
            const AppIcon(Glyph.chevronRight, color: Brand.inkSoft),
          ]),
        ),
      ),
    );
  }
}


/// Honest headline from the real data: shows the question-bank size, and switches to the real PYQ count once there are 100+ dated past-paper questions.
class _BankBanner extends StatelessWidget {
  const _BankBanner({required this.exams});
  final List<QuizExam> exams;

  @override
  Widget build(BuildContext context) {
    final totalQ = exams.fold<int>(0, (n, e) => n + e.questionCount);
    final totalPyq = exams.fold<int>(0, (n, e) => n + e.pyqQuestionCount);
    int floor(int n) => n >= 100 ? (n ~/ 100) * 100 : n;
    final pyqLed = totalPyq >= 100;
    final big = pyqLed ? '$totalPyq past-paper questions' : '${floor(totalQ)}+ practice questions';
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: Brand.border)),
      child: Row(children: [
        const IconBadge(Glyph.scroll, tone: IconTone.mint, size: 36),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(big, maxLines: 1, overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Brand.ink)),
            const SizedBox(height: 2),
            Text('${exams.length} exams · with the year they were asked',
                maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, color: Brand.inkSoft)),
          ]),
        ),
      ]),
    );
  }
}
