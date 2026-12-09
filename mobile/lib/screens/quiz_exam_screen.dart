import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import '../models/quiz_exam.dart';
import '../services/attempts.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/exam_art.dart';
import '../widgets/floating_art.dart';
import '../widgets/quiz_bits.dart';
import '../widgets/report_card.dart';
import '../widgets/sign_in_gate.dart';
import 'quiz_take_screen.dart';

String _plural(int n, String word) => '$n ${n == 1 ? word : '${word}s'}';

Future<void> _start(BuildContext context, QuizSet s) async {
  if (!await ensureSignedIn(context, artAsset: examArtFor(s)) || !context.mounted) {
    return;
  }
  Navigator.of(context).push(MaterialPageRoute(builder: (_) => QuizTakeScreen.byId(s.id)));
}

List<QuizSet> _allSets(QuizExam e) => [
      for (final p in e.papers) ...[...p.pastPapers, ...p.pyqs, ...p.mocks, ...p.subjects, ...p.topics],
    ];

/// Card for one exam on the Quiz tab grid: exam picture on a pastel band, a pencil ring of sets done.
class QuizExamCard extends StatelessWidget {
  const QuizExamCard({super.key, required this.exam, required this.tint});
  final QuizExam exam;
  final Color tint;

  @override
  Widget build(BuildContext context) =>
      ListenableBuilder(listenable: AttemptStore.instance, builder: (context, _) => _build(context));

  Widget _build(BuildContext context) {
    final e = exam;
    final radius = BorderRadius.circular(Radii.card);
    final all = _allSets(e);
    final done = AttemptStore.instance.doneIn(all);
    final pct = all.isEmpty ? 0 : (done * 100 / all.length).round();
    return DecoratedBox(
      decoration: BoxDecoration(color: Colors.white, borderRadius: radius, boxShadow: Brand.softShadow),
      child: Material(
        color: Colors.transparent,
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => QuizExamScreen(exam: e, tint: tint)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                height: 122,
                color: tint,
                child: Stack(children: [
                  Positioned.fill(
                    child: Padding(
                      padding: const EdgeInsets.only(top: 10, bottom: 4),
                      child: Align(alignment: Alignment.bottomCenter, child: ExamArt(asset: e.imageAsset, size: 104)),
                    ),
                  ),
                  if (e.orgShort != null)
                    Positioned(
                      left: 8,
                      top: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.85), borderRadius: BorderRadius.circular(99)),
                        child: Text(e.orgShort!, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Brand.ink)),
                      ),
                    ),
                ]),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      e.shortName,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.2),
                    ),
                    if (e.shortNameNp != null)
                      Text(
                        e.shortNameNp!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 13, color: Brand.inkSoft),
                      ),
                  ],
                ),
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.fromLTRB(10, 10, 12, 12),
                child: Row(
                  children: [
                    SketchRing(
                      value: pct,
                      size: 46,
                      stroke: 5,
                      color: rcGood,
                      child: Text('$done', style: rcBig(15, color: done > 0 ? quizGreen : Brand.inkSoft)),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            done > 0 ? '$done/${all.length} done' : '${all.length} sets',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: done > 0 ? quizGreen : Brand.ink),
                          ),
                          Text(
                            [
                              if (e.pyqQuestionCount > 0) '${e.pyqQuestionCount} PYQ',
                              if (e.pastPaperCount > 0) _plural(e.pastPaperCount, 'past paper'),
                              if (e.subjectCount > 0) _plural(e.subjectCount, 'subject'),
                              if (e.questionCount > 0) _plural(e.questionCount, 'question'),
                            ].join(' · '),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: Brand.inkSoft, height: 1.3),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One exam's question bank: a report-card hero, then each paper as a numbered path:
/// past papers → old questions by subject → mock tests → subject practice → topic practice.
class QuizExamScreen extends StatelessWidget {
  const QuizExamScreen({super.key, required this.exam, this.tint = Brand.sky100});
  final QuizExam exam;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    final e = exam;
    AttemptStore.instance.ensureLoaded();
    return Scaffold(
      appBar: AppBar(title: Text(e.shortName)),
      body: ListenableBuilder(
        listenable: AttemptStore.instance,
        builder: (context, _) => ListView(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
          children: [
            _Hero(exam: e, tint: tint),
            for (final p in e.papers) ...[const SizedBox(height: 26), _PaperSection(paper: p, tint: tint)],
            const SizedBox(height: 10),
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 4),
              child: Text(
                'Questions marked "Asked in" are real past-paper questions with the exam and year; any others are model questions written to the official syllabus.',
                style: TextStyle(color: Brand.inkFaint, fontSize: 12, height: 1.4),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Hero extends StatelessWidget {
  const _Hero({required this.exam, required this.tint});
  final QuizExam exam;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    final e = exam;
    final all = _allSets(e);
    final done = AttemptStore.instance.doneIn(all);
    final pct = all.isEmpty ? 0 : (done * 100 / all.length).round();
    final stats = [
      if (e.pyqQuestionCount > 0) (Icons.history_edu_rounded, '${e.pyqQuestionCount} PYQs'),
      if (e.pastPaperCount > 0) (Icons.event_note_rounded, _plural(e.pastPaperCount, 'past paper')),
      if (e.mockCount > 0) (Icons.timer_outlined, _plural(e.mockCount, 'mock test')),
      if (e.subjectCount > 0) (Icons.menu_book_rounded, _plural(e.subjectCount, 'subject')),
      if (e.questionCount > 0) (Icons.help_outline_rounded, _plural(e.questionCount, 'question')),
    ];
    return RcPaper(
      padding: const EdgeInsets.fromLTRB(16, 22, 16, 18),
      child: Column(
        children: [
          Row(
            children: [
              Container(
                width: 112,
                height: 112,
                decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
                child: FloatingArt(distance: 6, child: ExamArt(asset: e.imageAsset, size: 104)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (e.orgShort != null) ...[
                      Pill(e.orgShort!, fg: Brand.ink, bg: tint),
                      const SizedBox(height: 6),
                    ],
                    Text(e.name,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.2)),
                    if (e.nameNp != null) ...[
                      const SizedBox(height: 2),
                      Text(e.nameNp!,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 13.5, color: Brand.inkSoft)),
                    ],
                    if (e.level != null) ...[
                      const SizedBox(height: 6),
                      Pill(e.level!, icon: Icons.workspace_premium_outlined, fg: Brand.ink, bg: Colors.white),
                    ],
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: Brand.tileMint, borderRadius: BorderRadius.circular(20)),
            child: Row(
              children: [
                SketchRing(
                  value: pct,
                  size: 70,
                  stroke: 7,
                  color: rcGood,
                  child: Text('$pct%', style: rcBig(16, color: done > 0 ? quizGreen : Brand.inkSoft)),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('$done of ${all.length} sets done', style: rcBig(19)),
                      const SizedBox(height: 4),
                      Text(
                        done == 0 ? 'Start with step 1 below.' : 'Keep going, one set at a time!',
                        style: rcHand(size: 15, color: Brand.inkSoft),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if (stats.isNotEmpty) ...[
            const SizedBox(height: 12),
            Wrap(
              alignment: WrapAlignment.center,
              spacing: 6,
              runSpacing: 6,
              children: [
                for (final (icon, label) in stats) Pill(label, icon: icon, fg: Brand.inkSoft, bg: Brand.greyBg),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _PaperSection extends StatelessWidget {
  const _PaperSection({required this.paper, required this.tint});
  final QuizPaper paper;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    final p = paper;
    final store = AttemptStore.instance;
    final (typeFg, typeBg, typeIcon) = switch (p.type) {
      'objective_mcq' => (Brand.accentInk, Brand.sky100, Icons.check_box_outlined),
      'subjective_written' => (Brand.amber, Brand.amberBg, Icons.edit_note_rounded),
      'practical' => (quizGreen, Brand.greenBg, Icons.computer_rounded),
      _ => (Brand.inkSoft, Brand.greyBg, Icons.article_outlined),
    };

    // Each non-empty group becomes one numbered step on the path.
    final steps = <(String, String, Color, List<QuizSet>, Widget)>[
      if (p.pastPapers.isNotEmpty)
        ('Past papers', 'Real old exam papers, with the year', Brand.tileMint, p.pastPapers,
            _CardRow(sets: p.pastPapers, color: Brand.tileMint, icon: Icons.history_edu_rounded, iconColor: quizGreen)),
      if (p.pyqs.isNotEmpty)
        ('Old questions by subject', 'Past exam questions, sorted by subject', Brand.tileBlue, p.pyqs,
            _CardRow(sets: p.pyqs, color: Brand.tileBlue, icon: Icons.layers_rounded, iconColor: Brand.accentInk)),
      if (p.mocks.isNotEmpty)
        ('Mock tests', 'A full practice exam with a timer', Brand.tilePeach, p.mocks,
            _CardRow(sets: p.mocks, color: Brand.tilePeach, icon: Icons.timer_rounded, iconColor: const Color(0xFFC2410C))),
      if (p.subjects.isNotEmpty)
        ('Practice by subject', 'One subject at a time', Brand.tileLav, p.subjects,
            Column(children: [
              for (final s in p.subjects) ...[_SetTile(set: s, icon: Icons.menu_book_rounded, showTopics: true), const SizedBox(height: 8)],
            ])),
      if (p.topics.isNotEmpty)
        ('Practice by topic', 'Small sets on one topic', const Color(0xFFFFF4C2), p.topics,
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              for (final entry in _bySubject(p.topics).entries) ...[
                Padding(
                  padding: const EdgeInsets.fromLTRB(2, 2, 2, 8),
                  child: Row(children: [
                    Container(width: 4, height: 16, decoration: BoxDecoration(color: rcOrange, borderRadius: BorderRadius.circular(2))),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(entry.key,
                          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.25)),
                    ),
                    Text('${store.doneIn(entry.value)}/${entry.value.length}',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Brand.inkSoft)),
                  ]),
                ),
                for (final s in entry.value) ...[_SetTile(set: s, icon: Icons.label_outline_rounded), const SizedBox(height: 8)],
                const SizedBox(height: 4),
              ],
            ])),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Paper title
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(Radii.card), boxShadow: Brand.softShadow),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: tint, borderRadius: BorderRadius.circular(14)),
                child: p.badge != null
                    ? Text(p.badge!, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Brand.ink))
                    : const Icon(Icons.auto_stories_outlined, size: 20, color: Brand.ink),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(p.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.3)),
                    if (p.nameNp != null && p.nameNp != p.name)
                      Padding(
                        padding: const EdgeInsets.only(top: 2),
                        child: Text(p.nameNp!, style: const TextStyle(color: Brand.inkSoft, fontSize: 13, height: 1.3)),
                      ),
                    if (p.typeLabel.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Pill(p.typeLabel, icon: typeIcon, fg: typeFg, bg: typeBg),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        for (final (i, st) in steps.indexed) ...[
          QuizStepHeader(
            step: i + 1,
            title: st.$1,
            hint: st.$2,
            color: st.$3,
            done: store.doneIn(st.$4),
            total: st.$4.length,
          ),
          QuizPathRail(last: i == steps.length - 1, child: st.$5),
        ],
      ],
    );
  }
}

String _meta(QuizSet s) => [
      if (s.totalQuestions > 0) '${s.totalQuestions} Qs',
      if (s.timeLimitMinutes != null && s.timeLimitMinutes! > 0) '${s.timeLimitMinutes} min',
    ].join(' · ');

/// Horizontal row of pastel set cards (past papers, PYQs by subject, mocks).
class _CardRow extends StatelessWidget {
  const _CardRow({required this.sets, required this.color, required this.icon, required this.iconColor});
  final List<QuizSet> sets;
  final Color color;
  final IconData icon;
  final Color iconColor;

  @override
  Widget build(BuildContext context) => SizedBox(
        height: 190,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.only(right: 4, bottom: 4),
          itemCount: sets.length,
          separatorBuilder: (_, _) => const SizedBox(width: 10),
          itemBuilder: (context, i) => _SetCard(set: sets[i], color: color, icon: icon, iconColor: iconColor),
        ),
      );
}

class _SetCard extends StatelessWidget {
  const _SetCard({required this.set, required this.color, required this.icon, required this.iconColor});
  final QuizSet set;
  final Color color;
  final IconData icon;
  final Color iconColor;

  @override
  Widget build(BuildContext context) {
    final s = set;
    final prog = AttemptStore.instance.progressOf(s.id);
    final radius = BorderRadius.circular(22);
    final sub = s.paperLabel ?? (s.titleNp == null ? null : shortSetTitle(s.titleNp!, s, np: true));
    return SizedBox(
      width: 172,
      child: Material(
        color: color,
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => _start(context, s),
          child: Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              borderRadius: radius,
              border: Border.all(color: prog != null ? quizGreen.withValues(alpha: 0.45) : Colors.transparent, width: 1.5),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(
                  height: 46,
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
                        child: Icon(icon, size: 19, color: iconColor),
                      ),
                      const Spacer(),
                      if (prog != null) ScoreStamp(pct: prog.best, size: 46),
                    ],
                  ),
                ),
                const Spacer(),
                Text(
                  shortSetTitle(s.title, s),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Brand.ink, fontSize: 14.5, fontWeight: FontWeight.w800, height: 1.25),
                ),
                if (sub != null)
                  Text(sub, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Brand.inkSoft, fontSize: 12, height: 1.3)),
                Text(_meta(s),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Brand.inkSoft, fontSize: 12, fontWeight: FontWeight.w600)),
                const SizedBox(height: 8),
                if (prog != null)
                  Row(children: [
                    const Icon(Icons.check_circle_rounded, size: 18, color: quizGreen),
                    if (prog.count > 1) ...[
                      const SizedBox(width: 2),
                      Text('${prog.count}×', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: quizGreen)),
                    ],
                    const Spacer(),
                    const QuizReattemptPill(),
                  ])
                else
                  const Align(alignment: Alignment.centerRight, child: QuizStartPill()),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

Map<String, List<QuizSet>> _bySubject(List<QuizSet> sets) {
  final out = <String, List<QuizSet>>{};
  for (final s in sets) {
    out.putIfAbsent(s.subjectName ?? 'Other', () => []).add(s);
  }
  return out;
}

/// A subject or topic set as a white row: score stamp (or icon) on the left, Reattempt / chevron on the right.
class _SetTile extends StatelessWidget {
  const _SetTile({required this.set, required this.icon, this.showTopics = false});
  final QuizSet set;
  final IconData icon;
  final bool showTopics;

  @override
  Widget build(BuildContext context) {
    final s = set;
    final prog = AttemptStore.instance.progressOf(s.id);
    final title = shortSetTitle(s.title, s);
    final np = showTopics
        ? s.subjectNameNp
        : (s.titleNp == null ? null : shortSetTitle(s.titleNp!, s, np: true));
    final radius = BorderRadius.circular(18);
    return Material(
      color: prog != null ? const Color(0xFFF6FEF9) : Colors.white,
      borderRadius: radius,
      child: InkWell(
        borderRadius: radius,
        onTap: () => _start(context, s),
        child: Container(
          constraints: const BoxConstraints(minHeight: 64),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            borderRadius: radius,
            border: Border.all(color: prog != null ? quizGreen.withValues(alpha: 0.4) : Brand.border),
          ),
          child: Row(
            children: [
              SizedBox(
                width: 44,
                height: 44,
                child: prog != null
                    ? Center(child: ScoreStamp(pct: prog.best, size: 42))
                    : Container(
                        decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(14)),
                        child: Icon(icon, size: 20, color: Brand.accentInk),
                      ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.25)),
                    if (np != null && np != title && np != s.subjectName)
                      Text(np, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft, height: 1.3)),
                    if (showTopics && s.topics.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        s.topics.join(' · '),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12, color: Brand.inkSoft, height: 1.35),
                      ),
                    ],
                    const SizedBox(height: 3),
                    Text(_meta(s), style: const TextStyle(fontSize: 12, color: Brand.inkSoft, fontWeight: FontWeight.w600)),
                    if (prog != null) ...[
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [QuizDoneLine(prog), const QuizReattemptPill()],
                      ),
                    ],
                  ],
                ),
              ),
              if (prog == null) ...[
                const SizedBox(width: 8),
                Container(
                  width: 32,
                  height: 32,
                  decoration: const BoxDecoration(color: Brand.ink, shape: BoxShape.circle),
                  child: const Icon(Icons.play_arrow_rounded, size: 20, color: Colors.white),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
