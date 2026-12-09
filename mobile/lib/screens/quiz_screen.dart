import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import '../models/quiz_exam.dart';
import '../services/api.dart';
import '../services/attempts.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/exam_art.dart';
import '../widgets/sign_in_gate.dart';
import 'quiz_exam_screen.dart';
import 'quiz_take_screen.dart';

const _eyebrow = TextStyle(fontSize: 11.5, letterSpacing: 1, fontWeight: FontWeight.w700, color: Brand.sky500);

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
                    style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: Brand.ink, letterSpacing: -0.5),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Mock tests, past questions and topic practice for each exam.',
                    style: TextStyle(fontSize: 14, color: Brand.inkSoft, height: 1.4),
                  ),
                  const SizedBox(height: 16),
                  if (loading)
                    for (var r = 0; r < 2; r++)
                      const Padding(
                        padding: EdgeInsets.only(bottom: 12),
                        child: Row(children: [
                          Expanded(child: SkeletonBox(height: 236, radius: Radii.card)),
                          SizedBox(width: 12),
                          Expanded(child: SkeletonBox(height: 236, radius: Radii.card)),
                        ]),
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
                      const Padding(
                        padding: EdgeInsets.only(left: 4, bottom: 10),
                        child: Text('PRACTICE BY EXAM', style: _eyebrow),
                      ),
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
                            icon: Icons.quiz_outlined,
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

/// Two exam cards per row (one on narrow phones); cards in a row share the same height.
class _ExamGrid extends StatelessWidget {
  const _ExamGrid({required this.exams});
  final List<QuizExam> exams;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, c) {
        final cols = c.maxWidth < 328 ? 1 : 2;
        const gap = 12.0;
        return Column(
          children: [
            for (var r = 0; r < exams.length; r += cols)
              Padding(
                padding: const EdgeInsets.only(bottom: gap),
                child: IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (var k = 0; k < cols; k++) ...[
                        if (k > 0) const SizedBox(width: gap),
                        Expanded(
                          child: r + k < exams.length
                              ? QuizExamCard(exam: exams[r + k], tint: examTint(r + k))
                              : const SizedBox.shrink(),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

class _DailyCard extends StatelessWidget {
  const _DailyCard({required this.bundle, required this.onStart});
  final QuizBundle bundle;
  final VoidCallback onStart;

  @override
  Widget build(BuildContext context) {
    final s = bundle.set;
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(26),
        gradient: const LinearGradient(
          colors: [Color(0xFF0B1220), Color(0xFF1D3A5F)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Pill('Daily quiz', fg: Brand.ink, bg: Brand.sky200, icon: Icons.bolt_rounded),
        const SizedBox(height: 12),
        Text(s.title,
            style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w700, height: 1.3)),
        const SizedBox(height: 6),
        Text(
          [
            '${bundle.questions.length} questions',
            if (s.timeLimitMinutes != null) '${s.timeLimitMinutes} min',
            if (s.negativeMarkRate > 0) '−${s.negativeMarkRate} per wrong answer',
          ].join(' · '),
          style: const TextStyle(color: Brand.sky200, fontSize: 13),
        ),
        const SizedBox(height: 16),
        FilledButton.icon(
          style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: Brand.ink),
          onPressed: onStart,
          icon: const Icon(Icons.play_arrow_rounded),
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
              child: const Icon(Icons.quiz_rounded, color: Brand.ink),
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
            const Icon(Icons.chevron_right_rounded, color: Brand.inkSoft),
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
    final years = [for (final e in exams) ...e.pyqYears]..sort();
    final range = years.isEmpty ? '2072–2082' : '${years.first}–${years.last}';
    const digits = '०१२३४५६७८९';
    final rangeNp = range.split('').map((c) => int.tryParse(c) == null ? c : digits[int.parse(c)]).join();
    final title = pyqLed
        ? '${floor(totalPyq)}+ real PYQs from past exams, with the year they were asked'
        : '${floor(totalQ)}+ questions built on 10 years of Lok Sewa papers';
    final titleNp = pyqLed
        ? 'वर्षसहित विगतका परीक्षामा सोधिएका ${floor(totalPyq)}+ वास्तविक प्रश्न'
        : '१० वर्षका लोक सेवा प्रश्नपत्रमा आधारित ${floor(totalQ)}+ प्रश्न';
    final sub = pyqLed
        ? 'Plus ${floor(totalQ - totalPyq)}+ practice questions in the same pattern, mock tests, and subject-wise and topic-wise sets.'
        : 'Real past-paper questions (PYQ) are marked with the exam and year they were asked.';
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(color: Brand.ink, borderRadius: BorderRadius.circular(24)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(color: const Color(0x2634D399), borderRadius: BorderRadius.circular(99)),
            child: Text('Past papers $range · विगतका प्रश्नपत्र $rangeNp',
                style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFFA7F3D0))),
          ),
          const SizedBox(height: 10),
          Text(title, style: const TextStyle(fontSize: 18, height: 1.3, fontWeight: FontWeight.w800, color: Colors.white)),
          const SizedBox(height: 2),
          Text(titleNp, style: const TextStyle(fontSize: 13.5, height: 1.35, color: Color(0xCCFFFFFF))),
          const SizedBox(height: 8),
          Text(sub, style: const TextStyle(fontSize: 12.5, height: 1.4, color: Color(0x99FFFFFF))),
          const SizedBox(height: 12),
          Wrap(spacing: 8, runSpacing: 8, children: [
            _pill('${exams.length} exams', const Color(0x1AFFFFFF), Colors.white),
            if (totalPyq > 0) _pill('$totalPyq PYQs so far', const Color(0x3334D399), const Color(0xFFD1FAE5)),
          ]),
        ],
      ),
    );
  }

  Widget _pill(String t, Color bg, Color fg) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
        child: Text(t, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: fg)),
      );
}
