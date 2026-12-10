import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/quiz.dart';
import '../models/quiz_exam.dart';
import '../services/attempts.dart';
import '../theme.dart';
import '../widgets/exam_art.dart';
import '../widgets/floating_art.dart';
import '../widgets/quiz_bits.dart';
import '../widgets/report_card.dart';
import '../widgets/sign_in_gate.dart';
import '../widgets/sky.dart';
import 'quiz_take_screen.dart';

String _plural(int n, String word, [String? np]) => tr('$n ${n == 1 ? word : '${word}s'}', '${trNum(n)} ${np ?? word}');

Future<void> _start(BuildContext context, QuizSet s) async {
  if (!await ensureSignedIn(context, artAsset: examArtFor(s)) || !context.mounted) {
    return;
  }
  Navigator.of(context).push(MaterialPageRoute(builder: (_) => QuizTakeScreen.byId(s.id)));
}

List<QuizSet> _allSets(QuizExam e) => [
      for (final p in e.papers) ...[...p.pastPapers, ...p.pyqs, ...p.mocks, ...p.subjects, ...p.topics],
    ];

/// `.qz-exam`: white card with the exam picture on a pastel band, the org label,
/// PYQ count, and a pencil ring of sets done hanging off the band's bottom edge.
class QuizExamCard extends StatelessWidget {
  const QuizExamCard({super.key, required this.exam, required this.tint});
  final QuizExam exam;
  final Color tint;

  @override
  Widget build(BuildContext context) =>
      ListenableBuilder(listenable: AttemptStore.instance, builder: (context, _) => _build(context));

  Widget _build(BuildContext context) {
    final e = exam;
    final all = _allSets(e);
    final done = AttemptStore.instance.doneIn(all);
    final pct = all.isEmpty ? 0 : (done * 100 / all.length).round();
    void open() => Navigator.of(context).push(MaterialPageRoute(builder: (_) => QuizExamScreen(exam: e, tint: tint)));
    Widget label(String t, Color fg) => Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.85), borderRadius: BorderRadius.circular(99)),
          child: Text(t, style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: fg)),
        );
    return Semantics(
      button: true,
      label: tr('Open ${e.shortName} practice', '${e.shortName} अभ्यास खोल्नुहोस्'),
      child: GestureDetector(
        onTap: open,
        child: Container(
          decoration: softCard(),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            SizedBox(
              height: 168,
              child: Stack(clipBehavior: Clip.none, children: [
                Positioned.fill(
                  child: ClipRRect(
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(26)),
                    child: ColoredBox(
                      color: tint,
                      child: Stack(children: [
                        Positioned(
                          left: 0,
                          right: 0,
                          bottom: -16,
                          child: Center(child: ExamArt(asset: e.imageAsset, size: 180)),
                        ),
                      ]),
                    ),
                  ),
                ),
                if (e.orgShort != null) Positioned(left: 12, top: 12, child: label(e.orgShort!, Brand.ink)),
                if (e.pyqQuestionCount > 0)
                  Positioned(right: 12, top: 12, child: label('${e.pyqQuestionCount} PYQ', const Color(0xFF065F46))),
                Positioned(
                  right: 12,
                  bottom: -30,
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: const BoxDecoration(
                      color: Colors.white,
                      shape: BoxShape.circle,
                      boxShadow: [BoxShadow(color: Color(0x400B1220), blurRadius: 16, offset: Offset(0, 6), spreadRadius: -8)],
                    ),
                    child: SketchRing(
                      value: pct,
                      size: 64,
                      stroke: 6,
                      color: rcGood,
                      child: done > 0
                          ? Text('$pct%', style: Fonts.display(15, color: const Color(0xFF047857), spacing: 0))
                          : Text(tr('New', 'नयाँ'), style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                    ),
                  ),
                ),
              ]),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Padding(
                  padding: const EdgeInsets.only(right: 64),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(e.shortName, style: Fonts.display(19, weight: FontWeight.w600, height: 1.25, spacing: -0.2)),
                    if (e.shortNameNp != null)
                      Text(e.shortNameNp!, style: const TextStyle(fontSize: 13.5, color: Color(0xFF64748B))),
                  ]),
                ),
                const SizedBox(height: 8),
                done > 0
                    ? Row(children: [
                        const Icon(LucideIcons.circleCheck, size: 16, color: Color(0xFF047857)),
                        const SizedBox(width: 5),
                        Text('$done of ${all.length} sets done',
                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Color(0xFF047857))),
                      ])
                    : Text('${all.length} sets to practise',
                        style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                const SizedBox(height: 12),
                Row(children: [
                  Expanded(
                    child: Text(
                      [
                        if (e.pastPaperCount > 0) _plural(e.pastPaperCount, 'paper', 'प्रश्नपत्र'),
                        if (e.subjectCount > 0) _plural(e.subjectCount, 'subject', 'विषय'),
                      ].join(' · '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B)),
                    ),
                  ),
                  InkPill(label: tr('Open', 'खोल्नुहोस्'), trailing: LucideIcons.arrowRight, height: 44, fontSize: 14, onTap: open),
                ]),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}

/// One exam's question bank: a taped report-card hero, then each paper as a numbered
/// path: past papers → old questions by subject → mock tests → subject → topic practice.
class QuizExamScreen extends StatelessWidget {
  const QuizExamScreen({super.key, required this.exam, this.tint = Brand.sky100});
  final QuizExam exam;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    final e = exam;
    AttemptStore.instance.ensureLoaded();
    return Scaffold(
      backgroundColor: Brand.canvas,
      body: SkyBackground(
        child: SafeArea(
          bottom: false,
          child: ListenableBuilder(
            listenable: AttemptStore.instance,
            builder: (context, _) => ListView(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 40),
              children: [
                Align(alignment: Alignment.centerLeft, child: BackPill(label: tr('All exams', 'सबै परीक्षा'))),
                const SizedBox(height: 22),
                _Hero(exam: e, tint: tint),
                for (final p in e.papers) ...[const SizedBox(height: 24), _PaperSection(paper: p, tint: tint)],
                const SizedBox(height: 14),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: Text(
                    tr('Questions marked "Asked in" are real past-paper questions with the exam and year; any others are model questions written to the official syllabus.',
                        '"सोधिएको" लेखिएका प्रश्न विगतका वास्तविक प्रश्न हुन्; अरू आधिकारिक पाठ्यक्रम अनुसार लेखिएका नमुना प्रश्न हुन्।'),
                    style: const TextStyle(color: Brand.inkFaint, fontSize: 12, height: 1.45),
                  ),
                ),
              ],
            ),
          ),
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
    const green = (Color(0xFFECFDF5), Color(0xFF065F46));
    const sky = (Color(0xFFF0F9FF), Color(0xFF0C4A6E));
    const peach = (Color(0xFFFBE5D8), Color(0xFF9A3412));
    const grey = (Color(0xFFF1F5F9), Color(0xFF334155));
    final chips = [
      if (e.pastPaperCount > 0) (_plural(e.pastPaperCount, 'past paper', 'विगतको प्रश्नपत्र'), green),
      if (e.pyqQuestionCount > 0) ('${e.pyqQuestionCount} PYQs', green),
      if (e.mockCount > 0) (_plural(e.mockCount, 'mock test', 'नमुना परीक्षा'), sky),
      if (e.practiceSetCount > 0) (_plural(e.practiceSetCount, 'practice set', 'अभ्यास सेट'), peach),
      if (e.subjectCount > 0) (_plural(e.subjectCount, 'subject', 'विषय'), grey),
      if (e.questionCount > 0) (_plural(e.questionCount, 'question', 'प्रश्न'), grey),
    ];
    return RcPaper(
      tape: examInkFor(tint).withValues(alpha: 0.35),
      padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Center(
          child: Container(
            width: 150,
            height: 150,
            decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
            alignment: Alignment.center,
            child: FloatingArt(distance: 6, child: ExamArt(asset: e.imageAsset, size: 130)),
          ),
        ),
        const SizedBox(height: 16),
        if (e.orgShort != null) ...[
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(99),
              border: Border.all(color: Brand.slate200),
            ),
            child: Text(e.orgShort!, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Brand.ink)),
          ),
          const SizedBox(height: 8),
        ],
        Text(e.name, style: Fonts.display(26, weight: FontWeight.w600, height: 1.15)),
        const SizedBox(height: 4),
        Text([?e.nameNp, ?e.level].join(' · '), style: const TextStyle(fontSize: 15, color: Color(0xFF64748B), height: 1.4)),
        const SizedBox(height: 12),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final (t, (bg, fg)) in chips)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
              child: Text(t, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: fg)),
            ),
        ]),
        const SizedBox(height: 18),
        Center(
          child: Column(children: [
            SketchRing(
              value: pct,
              size: 120,
              stroke: 10,
              color: rcGood,
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Text.rich(TextSpan(children: [
                  TextSpan(text: '$done', style: rcBig(28)),
                  TextSpan(text: '/${all.length}', style: rcBig(16, color: Brand.slate400)),
                ])),
                const SizedBox(height: 2),
                Text(tr('sets done', 'सेट सकियो'), style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
              ]),
            ),
            const SizedBox(height: 4),
            Text(done > 0 ? tr('Keep going!', 'जारी राख्नुहोस्!') : tr('Start with step 1', 'चरण १ बाट सुरु गर्नुहोस्'), style: rcHand(size: 16, color: const Color(0xFFC2410C))),
          ]),
        ),
      ]),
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
    Widget cards(List<QuizSet> list, {bool topics = false}) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          for (final (i, s) in list.indexed) ...[
            if (i > 0) const SizedBox(height: 14),
            _SetCard(set: s, showTopics: topics),
          ],
        ]);

    // Each non-empty group becomes one numbered step on the path.
    final steps = <(String, String, Color, IconData, Color, List<QuizSet>, Widget)>[
      if (p.pastPapers.isNotEmpty)
        (tr('Past papers', 'विगतका प्रश्नपत्र'), tr('The real papers from earlier years. Start here.', 'अघिल्ला वर्षका वास्तविक प्रश्नपत्र। यहाँबाट सुरु गर्नुहोस्।'), const Color(0xFFC9F3E1), LucideIcons.calendarDays,
            const Color(0xFF059669), p.pastPapers, cards(p.pastPapers)),
      if (p.pyqs.isNotEmpty)
        (tr('Past questions by subject', 'विषयअनुसार विगतका प्रश्न'), tr('Old exam questions, grouped by subject.', 'पुराना परीक्षाका प्रश्न, विषयअनुसार।'), const Color(0xFFDFF1E1), LucideIcons.history,
            const Color(0xFF059669), p.pyqs, cards(p.pyqs)),
      if (p.mocks.isNotEmpty)
        (tr('Mock tests', 'नमुना परीक्षा'), tr('A full paper with a timer, just like exam day.', 'परीक्षाको दिन जस्तै समयसहितको पूरा प्रश्नपत्र।'), const Color(0xFFCFE4FF), LucideIcons.timer,
            const Color(0xFF0284C7), p.mocks, cards(p.mocks)),
      if (p.subjects.isNotEmpty)
        (tr('Practise by subject', 'विषयगत अभ्यास'), tr('One subject at a time.', 'एक पटकमा एउटा विषय।'), const Color(0xFFFBE5D8), LucideIcons.layers, const Color(0xFFD97706),
            p.subjects, cards(p.subjects, topics: true)),
      if (p.topics.isNotEmpty)
        (tr('Practise by topic', 'शीर्षकगत अभ्यास'), tr('Small sets on one topic. Good for weak spots.', 'एउटै शीर्षकका साना सेट। कमजोर भागका लागि राम्रो।'), const Color(0xFFFFE9F0), LucideIcons.listChecks,
            const Color(0xFFF43F5E), p.topics,
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              for (final entry in _bySubject(p.topics).entries) ...[
                Padding(
                  padding: const EdgeInsets.fromLTRB(0, 2, 0, 10),
                  child: Row(children: [
                    Container(width: 8, height: 20, decoration: BoxDecoration(color: const Color(0xFFFDA4AF), borderRadius: BorderRadius.circular(99))),
                    const SizedBox(width: 8),
                    Flexible(
                      child: Text(entry.key, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Brand.ink, height: 1.25)),
                    ),
                    const SizedBox(width: 8),
                    Text('${store.doneIn(entry.value)}/${entry.value.length}',
                        style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500, color: Color(0xFF64748B))),
                  ]),
                ),
                cards(entry.value),
                const SizedBox(height: 20),
              ],
            ])),
    ];

    return Container(
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 20),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.8),
        borderRadius: BorderRadius.circular(26),
        border: Border.all(color: Brand.slate200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Transform.rotate(
              angle: -0.07,
              child: Container(
                width: 48,
                height: 48,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: tint, borderRadius: BorderRadius.circular(16)),
                child: const Icon(LucideIcons.fileText, size: 24, color: Brand.ink),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(p.name, style: Fonts.display(20, weight: FontWeight.w600, height: 1.25, spacing: -0.2)),
                const SizedBox(height: 2),
                Text(
                  [if (p.nameNp != null && p.nameNp != p.name) p.nameNp!, if (p.typeLabel.isNotEmpty) p.typeLabel].join(' · '),
                  style: const TextStyle(color: Color(0xFF64748B), fontSize: 13.5, height: 1.35),
                ),
              ]),
            ),
          ]),
          const SizedBox(height: 22),
          for (final (i, st) in steps.indexed) ...[
            QuizStepHeader(
              step: i + 1,
              title: st.$1,
              hint: st.$2,
              color: st.$3,
              icon: st.$4,
              iconColor: st.$5,
              done: store.doneIn(st.$6),
              total: st.$6.length,
            ),
            QuizPathRail(last: i == steps.length - 1, child: st.$7),
          ],
        ],
      ),
    );
  }
}

Map<String, List<QuizSet>> _bySubject(List<QuizSet> sets) {
  final out = <String, List<QuizSet>>{};
  for (final s in sets) {
    out.putIfAbsent(s.subjectName ?? tr('Other', 'अन्य'), () => []).add(s);
  }
  return out;
}

/// `.qz-set`: white card with a grey outline (pale green once done, with a tick
/// sticker), title, sub-line, size and time, then best score + Reattempt or Start.
class _SetCard extends StatelessWidget {
  const _SetCard({required this.set, this.showTopics = false});
  final QuizSet set;
  final bool showTopics;

  @override
  Widget build(BuildContext context) {
    final s = set;
    final prog = AttemptStore.instance.progressOf(s.id);
    final title = shortSetTitle(s.title, s);
    final sub = showTopics
        ? s.subjectNameNp
        : (s.paperLabel ?? (s.titleNp == null ? null : shortSetTitle(s.titleNp!, s, np: true)));
    final done = prog != null;
    const meta = TextStyle(fontSize: 13, color: Color(0xFF475569));
    return Stack(clipBehavior: Clip.none, children: [
      Material(
        color: done ? const Color(0xFFF1FAF3) : Colors.white,
        borderRadius: BorderRadius.circular(20),
        child: InkWell(
          borderRadius: BorderRadius.circular(20),
          onTap: () => _start(context, s),
          child: Container(
            width: double.infinity,
            constraints: const BoxConstraints(minHeight: 96),
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: done ? const Color(0xFF9FD8B0) : const Color(0xFFE8EDF3), width: 2),
            ),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Padding(
                padding: const EdgeInsets.only(right: 16),
                child: Text(title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w600, color: Brand.ink, height: 1.3)),
              ),
              if (sub != null && sub != title) ...[
                const SizedBox(height: 2),
                Text(sub, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
              ],
              const SizedBox(height: 6),
              Wrap(spacing: 12, runSpacing: 2, children: [
                if (s.totalQuestions > 0)
                  Row(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(LucideIcons.listChecks, size: 14, color: Color(0xFF475569)),
                    const SizedBox(width: 4),
                    Text(_plural(s.totalQuestions, 'question', 'प्रश्न'), style: meta),
                  ]),
                if (s.timeLimitMinutes != null && s.timeLimitMinutes! > 0)
                  Row(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(LucideIcons.clock, size: 14, color: Color(0xFF475569)),
                    const SizedBox(width: 4),
                    Text(tr('${s.timeLimitMinutes} min', '${trNum(s.timeLimitMinutes!)} मिनेट'), style: meta),
                  ]),
                if (s.negativeMarkRate > 0 && s.kind == 'mock')
                  Text(tr('−${(s.negativeMarkRate * 100).round()}% per wrong', 'गलतमा −${trNum((s.negativeMarkRate * 100).round())}%'), style: const TextStyle(fontSize: 13, color: Color(0xFFE11D48))),
              ]),
              if (showTopics && s.topics.isNotEmpty) ...[
                const SizedBox(height: 6),
                Text.rich(
                  TextSpan(children: [
                    const WidgetSpan(
                      alignment: PlaceholderAlignment.middle,
                      child: Padding(padding: EdgeInsets.only(right: 4), child: Icon(LucideIcons.bookOpen, size: 14, color: Color(0xFFD97706))),
                    ),
                    TextSpan(text: s.topics.join(' · ')),
                  ]),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12.5, height: 1.5, color: Color(0xFF475569)),
                ),
              ],
              const SizedBox(height: 10),
              Row(children: [
                if (done) Expanded(child: QuizDoneLine(prog)) else const Spacer(),
                const SizedBox(width: 8),
                done ? const QuizReattemptPill() : const QuizStartPill(),
              ]),
            ]),
          ),
        ),
      ),
      if (done) const Positioned(top: -10, right: -8, child: QuizTickSticker()),
    ]);
  }
}
