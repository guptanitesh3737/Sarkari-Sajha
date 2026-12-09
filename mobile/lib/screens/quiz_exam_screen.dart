import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import '../models/quiz_exam.dart';
import '../services/attempts.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/exam_art.dart';
import '../widgets/floating_art.dart';
import '../widgets/sign_in_gate.dart';
import 'quiz_take_screen.dart';

const _eyebrow = TextStyle(fontSize: 11.5, letterSpacing: 1, fontWeight: FontWeight.w700, color: Brand.sky500);

String _plural(int n, String word) => '$n ${n == 1 ? word : '${word}s'}';

const _green = Color(0xFF027A48);

/// "✓ Attempted · best 78% · 2×" under a set the user has already taken.
class _DoneLine extends StatelessWidget {
  const _DoneLine(this.p, {this.onDark = false});
  final SetProgress p;
  final bool onDark;

  @override
  Widget build(BuildContext context) {
    final c = onDark ? const Color(0xFF6EE7B7) : _green;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(Icons.check_circle_rounded, size: 14, color: c),
        const SizedBox(width: 4),
        Flexible(
          child: Text(
            'Attempted · best ${p.best}%${p.count > 1 ? ' · ${p.count}×' : ''}',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: c),
          ),
        ),
      ],
    );
  }
}

/// Small "Reattempt" pill shown in place of the chevron.
class _ReattemptPill extends StatelessWidget {
  const _ReattemptPill();

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(99),
      border: Border.all(color: Brand.border),
    ),
    child: const Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(Icons.replay_rounded, size: 13, color: Brand.ink),
        SizedBox(width: 3),
        Text(
          'Reattempt',
          style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Brand.ink),
        ),
      ],
    ),
  );
}

Future<void> _start(BuildContext context, QuizSet s) async {
  if (!await ensureSignedIn(context, artAsset: examArtFor(s)) || !context.mounted) {
    return;
  }
  Navigator.of(context).push(MaterialPageRoute(builder: (_) => QuizTakeScreen.byId(s.id)));
}

/// Card for one exam on the Quiz tab grid (same look as the syllabus cards).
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
    final all = [
      for (final p in e.papers) ...p.pastPapers,
      for (final p in e.papers) ...p.pyqs,
      for (final p in e.papers) ...p.mocks,
      for (final p in e.papers) ...p.subjects,
      for (final p in e.papers) ...p.topics,
    ];
    final done = AttemptStore.instance.doneIn(all);
    return DecoratedBox(
      decoration: BoxDecoration(color: Colors.white, borderRadius: radius, boxShadow: Brand.softShadow),
      child: Material(
        color: Colors.transparent,
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => QuizExamScreen(exam: e, tint: tint),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                height: 128,
                color: tint,
                alignment: Alignment.bottomCenter,
                padding: const EdgeInsets.only(top: 10, bottom: 6),
                child: ExamArt(asset: e.imageAsset, size: 108),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (e.orgShort != null) Pill(e.orgShort!, fg: Brand.ink, bg: tint.withValues(alpha: 0.55)),
                    const SizedBox(height: 8),
                    Text(
                      e.shortName,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 15.5,
                        fontWeight: FontWeight.w800,
                        color: Brand.ink,
                        height: 1.2,
                      ),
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
              if (done > 0)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 0, 12, 6),
                  child: Row(
                    children: [
                      const Icon(Icons.check_circle_rounded, size: 14, color: _green),
                      const SizedBox(width: 4),
                      Text(
                        '$done/${all.length} done',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: _green),
                      ),
                    ],
                  ),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Padding(
                      padding: EdgeInsets.only(top: 1),
                      child: Icon(Icons.quiz_outlined, size: 14, color: Brand.sky500),
                    ),
                    const SizedBox(width: 5),
                    Expanded(
                      child: Text(
                        [
                          if (e.pyqQuestionCount > 0) '${e.pyqQuestionCount} PYQ',
                          if (e.pastPaperCount > 0) _plural(e.pastPaperCount, 'past paper'),
                          if (e.subjectCount > 0) _plural(e.subjectCount, 'subject'),
                          if (e.questionCount > 0) _plural(e.questionCount, 'question'),
                        ].join(' · '),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: Brand.inkSoft,
                          height: 1.35,
                        ),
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

/// One exam's question bank: hero, then a section per paper with past papers, mock tests,
/// subject-wise practice (named, with topics) and topic-wise practice grouped by subject.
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
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
          children: [
            _Hero(exam: e, tint: tint),
            for (final p in e.papers) ...[const SizedBox(height: 22), _PaperSection(paper: p, tint: tint)],
            const SizedBox(height: 18),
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

int _done(QuizExam e) => AttemptStore.instance.doneIn([
  for (final p in e.papers) ...[...p.pastPapers, ...p.pyqs, ...p.mocks, ...p.subjects, ...p.topics],
]);

class _Hero extends StatelessWidget {
  const _Hero({required this.exam, required this.tint});
  final QuizExam exam;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    final e = exam;
    final stats = [
      if (e.pyqQuestionCount > 0) (Icons.history_edu_rounded, '${e.pyqQuestionCount} PYQs'),
      if (e.pastPaperCount > 0) (Icons.event_note_rounded, _plural(e.pastPaperCount, 'past paper')),
      if (e.mockCount > 0) (Icons.timer_outlined, _plural(e.mockCount, 'mock test')),
      if (e.subjectCount > 0) (Icons.menu_book_rounded, _plural(e.subjectCount, 'subject')),
      if (_done(e) > 0) (Icons.check_circle_rounded, '${_done(e)} sets done'),
      if (e.questionCount > 0) (Icons.help_outline_rounded, _plural(e.questionCount, 'question')),
    ];
    return Container(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Radii.card),
        boxShadow: Brand.softShadow,
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [tint, Color.lerp(tint, Colors.white, 0.75)!],
        ),
      ),
      child: Column(
        children: [
          FloatingArt(distance: 8, child: ExamArt(asset: e.imageAsset, size: 150)),
          const SizedBox(height: 10),
          if (e.orgShort != null) Pill(e.orgShort!, fg: Brand.ink, bg: Colors.white.withValues(alpha: 0.8)),
          const SizedBox(height: 10),
          Text(
            e.name,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.2),
          ),
          if (e.nameNp != null) ...[
            const SizedBox(height: 4),
            Text(
              e.nameNp!,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 15, color: Brand.inkSoft),
            ),
          ],
          if (e.level != null) ...[
            const SizedBox(height: 10),
            Pill(e.level!, icon: Icons.workspace_premium_outlined, fg: Brand.ink, bg: Colors.white),
          ],
          if (stats.isNotEmpty) ...[
            const SizedBox(height: 12),
            Wrap(
              alignment: WrapAlignment.center,
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final (icon, label) in stats) Pill(label, icon: icon, fg: Brand.inkSoft, bg: Colors.white),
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
    final (typeFg, typeBg, typeIcon) = switch (p.type) {
      'objective_mcq' => (Brand.accentInk, Brand.sky100, Icons.check_box_outlined),
      'subjective_written' => (Brand.amber, Brand.amberBg, Icons.edit_note_rounded),
      'practical' => (const Color(0xFF027A48), Brand.greenBg, Icons.computer_rounded),
      _ => (Brand.inkSoft, Brand.greyBg, Icons.article_outlined),
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Paper title card
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(Radii.card),
            boxShadow: Brand.softShadow,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: tint, borderRadius: BorderRadius.circular(14)),
                child: p.badge != null
                    ? Text(
                        p.badge!,
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Brand.ink),
                      )
                    : const Icon(Icons.auto_stories_outlined, size: 20, color: Brand.ink),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      p.name,
                      style: const TextStyle(
                        fontSize: 15.5,
                        fontWeight: FontWeight.w700,
                        color: Brand.ink,
                        height: 1.3,
                      ),
                    ),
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
        if (p.pastPapers.isNotEmpty) ...[
          const SizedBox(height: 14),
          _SubHeading('PREVIOUS YEAR PAPERS', count: p.pastPapers.length),
          SizedBox(
            height: 148,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              clipBehavior: Clip.none,
              itemCount: p.pastPapers.length,
              separatorBuilder: (_, _) => const SizedBox(width: 10),
              itemBuilder: (context, i) => _PyqCard(set: p.pastPapers[i]),
            ),
          ),
        ],
        if (p.pyqs.isNotEmpty) ...[
          const SizedBox(height: 14),
          _SubHeading('PREVIOUS YEAR QUESTIONS · SUBJECT-WISE', count: p.pyqs.length),
          SizedBox(
            height: 148,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              clipBehavior: Clip.none,
              itemCount: p.pyqs.length,
              separatorBuilder: (_, _) => const SizedBox(width: 10),
              itemBuilder: (context, i) => _PyqCard(set: p.pyqs[i]),
            ),
          ),
        ],
        if (p.mocks.isNotEmpty) ...[
          const SizedBox(height: 14),
          _SubHeading('MOCK TESTS', count: p.mocks.length),
          SizedBox(
            height: 150,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              clipBehavior: Clip.none,
              itemCount: p.mocks.length,
              separatorBuilder: (_, _) => const SizedBox(width: 10),
              itemBuilder: (context, i) => _MockCard(set: p.mocks[i], tint: tint),
            ),
          ),
        ],
        if (p.subjects.isNotEmpty) ...[
          const SizedBox(height: 14),
          _SubHeading('SUBJECT-WISE PRACTICE', count: p.subjects.length),
          for (final s in p.subjects) ...[_SubjectTile(set: s), const SizedBox(height: 8)],
        ],
        if (p.topics.isNotEmpty) ...[
          const SizedBox(height: 14),
          _SubHeading('TOPIC-WISE PRACTICE', count: p.topics.length),
          for (final entry in _bySubject(p.topics).entries) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 4, 4, 8),
              child: Row(
                children: [
                  Container(
                    width: 4,
                    height: 16,
                    decoration: BoxDecoration(color: Brand.sky500, borderRadius: BorderRadius.circular(2)),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      entry.key,
                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.25),
                    ),
                  ),
                ],
              ),
            ),
            for (final s in entry.value) ...[
              _SetTile(set: s, icon: Icons.label_outline_rounded),
              const SizedBox(height: 8),
            ],
          ],
        ],
      ],
    );
  }
}

class _SubHeading extends StatelessWidget {
  const _SubHeading(this.text, {required this.count});
  final String text;
  final int count;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(left: 4, bottom: 8),
    child: Text('$text · $count', style: _eyebrow),
  );
}

String _meta(QuizSet s) => [
  if (s.totalQuestions > 0) '${s.totalQuestions} Qs',
  if (s.timeLimitMinutes != null && s.timeLimitMinutes! > 0) '${s.timeLimitMinutes} min',
].join(' · ');

class _MockCard extends StatelessWidget {
  const _MockCard({required this.set, required this.tint});
  final QuizSet set;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    final s = set;
    final radius = BorderRadius.circular(20);
    return SizedBox(
      width: 172,
      child: Material(
        color: Brand.ink,
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => _start(context, s),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 30,
                      height: 30,
                      decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
                      child: Icon(
                        AttemptStore.instance.progressOf(s.id) == null
                            ? Icons.play_arrow_rounded
                            : Icons.replay_rounded,
                        size: 20,
                        color: Brand.ink,
                      ),
                    ),
                    if (AttemptStore.instance.progressOf(s.id) != null) ...[
                      const SizedBox(width: 8),
                      const Text(
                        'Reattempt',
                        style: TextStyle(color: Colors.white, fontSize: 12.5, fontWeight: FontWeight.w700),
                      ),
                    ],
                  ],
                ),
                const Spacer(),
                Text(
                  shortSetTitle(s.title, s),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w700),
                ),
                if (s.titleNp != null)
                  Text(
                    shortSetTitle(s.titleNp!, s, np: true),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Brand.sky200, fontSize: 12),
                  ),
                const SizedBox(height: 6),
                Text(
                  _meta(s),
                  style: const TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w600),
                ),
                if (AttemptStore.instance.progressOf(s.id) case final p?) ...[
                  const SizedBox(height: 4),
                  _DoneLine(p, onDark: true),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _PyqCard extends StatelessWidget {
  const _PyqCard({required this.set});
  final QuizSet set;

  @override
  Widget build(BuildContext context) {
    final s = set;
    final radius = BorderRadius.circular(20);
    const green = Color(0xFF027A48);
    return SizedBox(
      width: 172,
      child: Material(
        color: Brand.greenBg,
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => _start(context, s),
          child: Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              borderRadius: radius,
              border: Border.all(color: green.withValues(alpha: 0.18)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.history_edu_rounded, size: 20, color: green),
                    const Spacer(),
                    if (AttemptStore.instance.progressOf(s.id) != null) const _ReattemptPill(),
                  ],
                ),
                const Spacer(),
                Text(
                  shortSetTitle(s.title, s),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Brand.ink, fontSize: 14, fontWeight: FontWeight.w700, height: 1.25),
                ),
                if (s.paperLabel != null)
                  Text(
                    s.paperLabel!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Brand.inkSoft, fontSize: 11.5, height: 1.3),
                  ),
                const SizedBox(height: 4),
                Text(
                  _meta(s),
                  style: const TextStyle(color: green, fontSize: 12, fontWeight: FontWeight.w600),
                ),
                if (AttemptStore.instance.progressOf(s.id) case final p?) ...[const SizedBox(height: 2), _DoneLine(p)],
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

/// A subject (syllabus unit) with its name in both languages and the topics it covers.
class _SubjectTile extends StatelessWidget {
  const _SubjectTile({required this.set});
  final QuizSet set;

  @override
  Widget build(BuildContext context) {
    final s = set;
    final title = shortSetTitle(s.title, s);
    final np = s.subjectNameNp;
    final radius = BorderRadius.circular(18);
    return Material(
      color: Colors.white,
      borderRadius: radius,
      child: InkWell(
        borderRadius: radius,
        onTap: () => _start(context, s),
        child: Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            borderRadius: radius,
            border: Border.all(
              color: AttemptStore.instance.progressOf(s.id) != null ? _green.withValues(alpha: 0.35) : Brand.border,
            ),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(color: Brand.amberBg, borderRadius: BorderRadius.circular(10)),
                child: const Icon(Icons.menu_book_rounded, size: 18, color: Brand.amber),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w800,
                        color: Brand.ink,
                        height: 1.25,
                      ),
                    ),
                    if (np != null && np != s.subjectName)
                      Text(np, style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft, height: 1.3)),
                    if (s.topics.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text.rich(
                        TextSpan(
                          children: [
                            const TextSpan(
                              text: 'Topics: ',
                              style: TextStyle(fontWeight: FontWeight.w700, color: Brand.ink),
                            ),
                            TextSpan(text: s.topics.join(' · ')),
                          ],
                        ),
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12, color: Brand.inkSoft, height: 1.4),
                      ),
                    ],
                    const SizedBox(height: 6),
                    Text(
                      _meta(s),
                      style: const TextStyle(fontSize: 12, color: Brand.inkSoft, fontWeight: FontWeight.w600),
                    ),
                    if (AttemptStore.instance.progressOf(s.id) case final p?) ...[
                      const SizedBox(height: 4),
                      _DoneLine(p),
                    ],
                  ],
                ),
              ),
              if (AttemptStore.instance.progressOf(s.id) != null)
                const _ReattemptPill()
              else
                const Icon(Icons.chevron_right_rounded, color: Brand.inkSoft),
            ],
          ),
        ),
      ),
    );
  }
}

class _SetTile extends StatelessWidget {
  const _SetTile({required this.set, required this.icon});
  final QuizSet set;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final s = set;
    final title = shortSetTitle(s.title, s);
    final titleNp = s.titleNp == null ? null : shortSetTitle(s.titleNp!, s, np: true);
    final radius = BorderRadius.circular(18);
    return Material(
      color: Colors.white,
      borderRadius: radius,
      child: InkWell(
        borderRadius: radius,
        onTap: () => _start(context, s),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
          decoration: BoxDecoration(
            borderRadius: radius,
            border: Border.all(
              color: AttemptStore.instance.progressOf(s.id) != null ? _green.withValues(alpha: 0.35) : Brand.border,
            ),
          ),
          child: Row(
            children: [
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(10)),
                child: Icon(icon, size: 17, color: Brand.accentInk),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Brand.ink, height: 1.25),
                    ),
                    if (titleNp != null && titleNp != title)
                      Text(
                        titleNp,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft),
                      ),
                    const SizedBox(height: 2),
                    Text(
                      _meta(s),
                      style: const TextStyle(fontSize: 12, color: Brand.inkSoft, fontWeight: FontWeight.w600),
                    ),
                    if (AttemptStore.instance.progressOf(s.id) case final p?) ...[
                      const SizedBox(height: 3),
                      _DoneLine(p),
                    ],
                  ],
                ),
              ),
              if (AttemptStore.instance.progressOf(s.id) != null)
                const _ReattemptPill()
              else
                const Icon(Icons.chevron_right_rounded, color: Brand.inkSoft),
            ],
          ),
        ),
      ),
    );
  }
}
