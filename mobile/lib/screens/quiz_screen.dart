import 'package:lucide_icons_flutter/lucide_icons.dart';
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
import '../widgets/sky.dart';
import '../widgets/vacancies_parts.dart';
import 'home_shell.dart';
import 'quiz_exam_screen.dart';
import 'quiz_take_screen.dart';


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
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(children: [
          TopBar(trailing: AccountButton(onTap: () => HomeShell.goTo(context, HomeShell.profile))),
          Expanded(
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

                final items = <Widget>[
                  const SizedBox(height: 12),
                  const PageTitle(
                    lead: 'Practice for',
                    mark: 'Lok Sewa',
                    sub: 'Timed, PSC-format mock papers with negative marking and explanations for every answer.',
                  ),
                  const SizedBox(height: 24),
                  if (loading) ...[
                    const SkeletonBox(height: 300, radius: 26),
                    const SizedBox(height: 20),
                    const SkeletonBox(height: 320, radius: 26),
                  ] else if (snap.hasError)
                    ErrorView(error: snap.error!, onRetry: _refresh)
                  else ...[
                    if (exams.isNotEmpty) ...[
                      ListenableBuilder(
                        listenable: AttemptStore.instance,
                        builder: (context, _) => _BankBanner(exams: exams),
                      ),
                      const SizedBox(height: 22),
                    ],
                    if (daily != null && daily.questions.isNotEmpty) ...[
                      _DailyCard(bundle: daily, onStart: () => _open(daily.set, bundle: daily)),
                      const SizedBox(height: 26),
                    ],
                    if (exams.isNotEmpty) ...[
                      Padding(
                        padding: const EdgeInsets.only(left: 4, bottom: 16),
                        child: Text('Choose your exam', style: Fonts.display(20, weight: FontWeight.w600)),
                      ),
                      for (final (i, e) in exams.indexed)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 20),
                          child: QuizExamCard(exam: e, tint: examTint(i)),
                        ),
                    ],
                    if (others.isNotEmpty || exams.isEmpty) ...[
                      Padding(
                        padding: const EdgeInsets.only(left: 4, top: 6, bottom: 12),
                        child: Text(exams.isEmpty ? 'Practice sets' : 'Other quizzes', style: Fonts.display(20, weight: FontWeight.w600)),
                      ),
                      if (categories.length > 1)
                        SizedBox(
                          height: 44,
                          child: ListView(scrollDirection: Axis.horizontal, children: [
                            for (final c in [null, ...categories])
                              Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: InkPill(
                                  label: c ?? 'All',
                                  height: 40,
                                  fontSize: 13.5,
                                  color: _category == c ? Brand.ink : Colors.white,
                                  fg: _category == c ? Colors.white : Brand.ink,
                                  onTap: () => setState(() => _category = c),
                                ),
                              ),
                          ]),
                        ),
                      const SizedBox(height: 12),
                      if (sets.isEmpty)
                        const MessageView(
                            icon: LucideIcons.fileQuestion,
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
                ];
                return RefreshIndicator(
                  onRefresh: _refresh,
                  child: ListView.builder(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
                    itemCount: items.length,
                    itemBuilder: (context, i) => items[i],
                  ),
                );
              },
            ),
          ),
        ]),
      ),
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
    final chips = [
      (LucideIcons.circleHelp, '${bundle.questions.length} questions'),
      if (s.timeLimitMinutes != null) (LucideIcons.timer, '${s.timeLimitMinutes} min'),
      if (s.negativeMarkRate > 0) (LucideIcons.circleMinus, '−${s.negativeMarkRate} per wrong'),
    ];
    return RcPaper(
      tape: const Color(0xFFBFE0F7),
      padding: const EdgeInsets.fromLTRB(20, 24, 18, 20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text("Today's quiz", style: rcHand(size: 17, color: const Color(0xFFC2410C))),
              const SizedBox(height: 4),
              Text(s.title,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: Fonts.display(21, weight: FontWeight.w600, height: 1.25)),
            ]),
          ),
          const SizedBox(width: 8),
          Image.asset('assets/illustrations/trophy.png', width: 76, height: 76, errorBuilder: (_, _, _) => const SizedBox.shrink()),
        ]),
        const SizedBox(height: 12),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final (icon, t) in chips) FactChip(icon, t),
        ]),
        const SizedBox(height: 16),
        Align(
          alignment: Alignment.centerLeft,
          child: PopButton(label: 'Start daily quiz', icon: LucideIcons.play, onTap: onStart),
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
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(20),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: const Color(0xFFE8EDF3), width: 2),
          ),
          child: Row(children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(color: Brand.sky100, borderRadius: BorderRadius.circular(14)),
              child: const Icon(LucideIcons.fileQuestion, color: Brand.ink),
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
            const Icon(LucideIcons.chevronRight, color: Brand.inkSoft),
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
    final title = pyqLed
        ? '${floor(totalPyq)}+ real PYQs from past exams, with the year they were asked'
        : '${floor(totalQ)}+ questions built on 10 years of Lok Sewa papers';
    final titleNp = pyqLed
        ? 'वर्षसहित विगतका परीक्षामा सोधिएका ${floor(totalPyq)}+ वास्तविक प्रश्न'
        : '१० वर्षका लोक सेवा प्रश्नपत्रमा आधारित ${floor(totalQ)}+ प्रश्न';
    final sub = pyqLed
        ? 'Plus ${floor(totalQ - totalPyq)}+ practice questions in the same pattern, mock tests, and subject-wise and topic-wise sets.'
        : 'Real past-paper questions (PYQ) are marked with the exam and year they were asked.';
    final allDone = exams.fold<int>(0, (n, e) => n + AttemptStore.instance.doneIn(_setsOf(e)));
    Widget tile(String big, String label, Color bg) => Expanded(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(18)),
            child: Column(children: [
              FittedBox(child: Text(big, style: rcBig(30))),
              const SizedBox(height: 2),
              Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF344054))),
            ]),
          ),
        );
    return RcPaper(
      tape: const Color(0xFFFFD6A8),
      padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
            decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(99)),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              const Icon(LucideIcons.history, size: 14, color: Color(0xFF065F46)),
              const SizedBox(width: 6),
              Text('Past papers $range', style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF065F46))),
            ]),
          ),
          const SizedBox(height: 10),
          Text(title, style: Fonts.display(21, weight: FontWeight.w600, height: 1.3)),
          const SizedBox(height: 4),
          Text(titleNp, style: const TextStyle(fontSize: 13.5, height: 1.4, color: Color(0xFF64748B))),
          const SizedBox(height: 8),
          Text(sub, style: const TextStyle(fontSize: 14, height: 1.5, color: Color(0xFF475569))),
          const SizedBox(height: 10),
          Text(
            allDone > 0
                ? 'You have finished $allDone ${allDone == 1 ? 'set' : 'sets'}. Pick an exam to keep going.'
                : 'Pick your exam below. I will tick every set you finish.',
            style: rcHand(size: 17, color: const Color(0xFFC2410C)),
          ),
          const SizedBox(height: 16),
          Row(children: [
            tile('${exams.length}', 'exams', Brand.tileBlue),
            if (totalPyq > 0) ...[const SizedBox(width: 10), tile('$totalPyq', 'PYQs so far', Brand.tileMint)],
          ]),
        ],
      ),
    );
  }
}

List<QuizSet> _setsOf(QuizExam e) => [
      for (final p in e.papers) ...[...p.pastPapers, ...p.pyqs, ...p.mocks, ...p.subjects, ...p.topics],
    ];
