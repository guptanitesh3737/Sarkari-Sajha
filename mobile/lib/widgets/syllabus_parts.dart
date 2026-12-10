import 'dart:math' as math;

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/syllabus.dart';
import '../theme.dart';
import 'common.dart';
import 'exam_art.dart';
import 'floating_art.dart';
import 'report_card.dart';
import 'sky.dart';
import 'syllabus_progress.dart';

/// Building blocks of the Syllabus screens, copied from the website
/// (SyllabusBrowser.tsx + syllabus/parts.tsx + styles/syllabus.css): outlined exam
/// cards with a dotted art panel, fact chips, the dashed "road to the job",
/// paper cards with a roman-numeral badge and the unit checklist.

String sylPlural(int n, String word) => '$n ${n == 1 ? word : '${word}s'}';

/// 45 → "45 min", 120 → "2 hr", 150 → "2 hr 30 min".
String sylTime(int minutes) {
  if (minutes < 60) return '$minutes min';
  final h = minutes ~/ 60, m = minutes % 60;
  return m == 0 ? '$h hr' : '$h hr $m min';
}

int sylTotalMinutes(SyllabusPost p) => p.papers.fold(0, (s, pp) => s + (pp.minutes ?? 0));

IconData sylPaperIcon(String? type) => switch (type) {
      'objective_mcq' => LucideIcons.listChecks,
      'subjective' || 'subjective_written' => LucideIcons.notebookPen,
      'practical' => LucideIcons.keyboard,
      'interview' => LucideIcons.mic,
      _ => LucideIcons.fileText,
    };

/// Darker shade of a pastel tint, for text/icons drawn on it.
Color sylDeep(Color tint) => Color.lerp(tint, Brand.ink, 0.55)!;

/// `.sy-chip`: tinted icon circle, bold number, one word.
class SylChip extends StatelessWidget {
  const SylChip({super.key, required this.icon, required this.value, this.label = '', this.tint = const Color(0xFFE3EEF9), this.bg = const Color(0xFFF2F4F7)});
  final IconData icon;
  final String value;
  final String label;
  final Color tint;
  final Color bg;

  @override
  Widget build(BuildContext context) => Container(
        height: 32,
        padding: const EdgeInsets.fromLTRB(5, 0, 10, 0),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Container(
            width: 22,
            height: 22,
            decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
            child: Icon(icon, size: 12, color: Brand.ink),
          ),
          const SizedBox(width: 6),
          Text(value, style: Fonts.display(14, spacing: 0, height: 1)),
          if (label.isNotEmpty) ...[
            const SizedBox(width: 4),
            Text(label, style: const TextStyle(fontSize: 12.5, color: Color(0xFF344054))),
          ],
        ]),
      );
}

/// `.sy-bar`: rounded track with a bar that grows in.
class SylBar extends StatelessWidget {
  const SylBar({super.key, required this.value, this.color = rcGood, this.height = 10, this.track = const Color(0xFFEEF1F5)});
  final double value; // 0..1
  final Color color;
  final double height;
  final Color track;

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(99),
        child: Container(
          height: height,
          color: track,
          alignment: Alignment.centerLeft,
          child: TweenAnimationBuilder<double>(
            tween: Tween(begin: 0, end: value.clamp(0.0, 1.0)),
            duration: const Duration(milliseconds: 800),
            curve: const Cubic(.3, .8, .3, 1),
            builder: (context, w, _) => FractionallySizedBox(
              widthFactor: w,
              child: Container(decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(99))),
            ),
          ),
        ),
      );
}

/// Faint dot grid (art panels).
class DotGrid extends StatelessWidget {
  const DotGrid({super.key, this.gap = 16, this.color = const Color(0x140B1220)});
  final double gap;
  final Color color;

  @override
  Widget build(BuildContext context) => CustomPaint(painter: _DotGridPainter(gap, color), size: Size.infinite);
}

class _DotGridPainter extends CustomPainter {
  _DotGridPainter(this.gap, this.color);
  final double gap;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()..color = color;
    for (double y = gap / 2; y < size.height; y += gap) {
      for (double x = gap / 2; x < size.width; x += gap) {
        canvas.drawCircle(Offset(x, y), 1.1, p);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DotGridPainter old) => old.gap != gap || old.color != color;
}

// ---------------------------------------------------------------- exam picker

/// `.sy-card`: cream card with an ink outline and hard shadow; a dotted, tinted art
/// panel with the org sticker and rank, then name, fact chips and an "Open" pill.
class SyllabusExamCard extends StatelessWidget {
  const SyllabusExamCard({super.key, required this.post, required this.tint, required this.rank, required this.onTap});
  final SyllabusPost post;
  final Color tint;
  final int rank;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final p = post;
    final minutes = sylTotalMinutes(p);
    final (done, total) = SyllabusProgress.instance.countFor(p);
    return Semantics(
      button: true,
      label: tr('Open ${p.title} syllabus', '${p.title} पाठ्यक्रम खोल्नुहोस्'),
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          margin: const EdgeInsets.only(right: 4, bottom: 4),
          decoration: popBox(color: Brand.paper, radius: 26),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(24),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              SizedBox(
                height: 168,
                child: Stack(clipBehavior: Clip.hardEdge, children: [
                  Positioned.fill(child: ColoredBox(color: tint, child: const DotGrid())),
                  Positioned(
                    left: 0,
                    right: 0,
                    bottom: -18,
                    child: Center(child: ExamArt(asset: p.imageAsset, size: 184)),
                  ),
                  if (p.orgShort != null) Positioned(left: 12, top: 12, child: Sticker(p.orgShort!)),
                  Positioned(
                    right: 12,
                    top: 12,
                    child: Transform.rotate(
                      angle: 0.14,
                      child: Container(
                        width: 40,
                        height: 40,
                        alignment: Alignment.center,
                        decoration: const BoxDecoration(
                          color: Brand.ink,
                          shape: BoxShape.circle,
                          boxShadow: [BoxShadow(color: Color(0x26000000), offset: Offset(0, 2))],
                        ),
                        child: Text('$rank', style: Fonts.display(15, color: Colors.white, spacing: 0)),
                      ),
                    ),
                  ),
                  // Dashed edge between the picture and the text.
                  const Positioned(left: 0, right: 0, bottom: 0, child: DashedLine(color: Color(0x2E0B1220))),
                ]),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 16, 16, 16),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(p.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: Fonts.display(20, weight: FontWeight.w600)),
                  if (p.titleNp != null) ...[
                    const SizedBox(height: 2),
                    Text(p.titleNp!, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5, color: Color(0xFF475569))),
                  ],
                  const SizedBox(height: 12),
                  Wrap(spacing: 6, runSpacing: 6, children: [
                    SylChip(icon: LucideIcons.fileText, value: '${p.papers.length}', label: p.papers.length == 1 ? 'paper' : 'papers', tint: tint),
                    if (p.totalMarks > 0) SylChip(icon: LucideIcons.award, value: '${p.totalMarks}', label: 'marks', tint: tint),
                    if (minutes > 0) SylChip(icon: LucideIcons.clock, value: sylTime(minutes), tint: tint),
                  ]),
                  if (done > 0 && total > 0) ...[
                    const SizedBox(height: 12),
                    Row(children: [
                      Expanded(child: SylBar(value: done / total, height: 8)),
                      const SizedBox(width: 10),
                      Text('$done of $total studied', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF12803F))),
                    ]),
                  ],
                  const SizedBox(height: 16),
                  Row(children: [
                    Expanded(
                      child: Text(sylPlural(p.topicCount, 'topic'),
                          maxLines: 1, style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
                    ),
                    InkPill(label: tr('Open', 'खोल्नुहोस्'), trailing: LucideIcons.arrowRight, height: 44, fontSize: 14, onTap: onTap),
                  ]),
                ]),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- one exam

/// The exam on a taped sheet of paper: floating picture, org pill, name, fact chips,
/// links to the official PDF and the practice tests, and a fold-out "About this exam".
class SyllabusHero extends StatefulWidget {
  const SyllabusHero({super.key, required this.post, required this.tint, this.onPractise});
  final SyllabusPost post;
  final Color tint;
  final VoidCallback? onPractise;

  @override
  State<SyllabusHero> createState() => _SyllabusHeroState();
}

class _SyllabusHeroState extends State<SyllabusHero> {
  bool _about = false;

  @override
  Widget build(BuildContext context) {
    final p = widget.post;
    final tint = widget.tint;
    final minutes = sylTotalMinutes(p);
    final units = p.papers.fold<int>(0, (n, x) => n + x.chapters.length);
    final sub = [p.service, p.level].whereType<String>().join(' · ');
    return RcPaper(
      tape: tint,
      padding: const EdgeInsets.fromLTRB(20, 22, 20, 14),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Center(child: FloatingArt(distance: 5, child: ExamArt(asset: p.imageAsset, size: 124))),
        const SizedBox(height: 6),
        if (p.orgShort != null)
          Container(
            height: 28,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(color: Brand.ink, borderRadius: BorderRadius.circular(99)),
            child: Center(
              widthFactor: 1,
              child: Text(p.orgShort!, style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700)),
            ),
          ),
        const SizedBox(height: 8),
        Text(p.name, style: Fonts.display(28, weight: FontWeight.w600, height: 1.1)),
        if (p.nameNp != null) ...[
          const SizedBox(height: 4),
          Text(p.nameNp!, style: const TextStyle(fontSize: 16, color: Color(0xFF475569))),
        ],
        if (sub.isNotEmpty) ...[
          const SizedBox(height: 4),
          Text(sub, style: const TextStyle(fontSize: 13.5, height: 1.4, color: Color(0xFF475569))),
        ],
        const SizedBox(height: 14),
        Wrap(spacing: 8, runSpacing: 8, children: [
          SylChip(icon: LucideIcons.fileText, value: '${p.papers.length}', label: p.papers.length == 1 ? 'paper' : 'papers', tint: examTints[0]),
          if (p.totalMarks > 0) SylChip(icon: LucideIcons.award, value: '${p.totalMarks}', label: 'marks', tint: examTints[1]),
          if (minutes > 0) SylChip(icon: LucideIcons.clock, value: sylTime(minutes), tint: examTints[2]),
          SylChip(icon: LucideIcons.layers, value: '$units', label: units == 1 ? 'subject' : 'subjects', tint: examTints[3]),
        ]),
        const SizedBox(height: 6),
        Wrap(spacing: 16, children: [
          if (p.sourceUrl != null)
            _LinkButton(
              icon: LucideIcons.shieldCheck,
              iconColor: const Color(0xFF059669),
              label: tr('Official syllabus (PDF)', 'आधिकारिक पाठ्यक्रम (PDF)'),
              trailing: LucideIcons.externalLink,
              color: Brand.accentInk,
              onTap: () => openUrl(context, p.sourceUrl),
            ),
          if (widget.onPractise != null)
            _LinkButton(
              icon: LucideIcons.target,
              iconColor: const Color(0xFFF97316),
              label: tr('All practice tests', 'सबै अभ्यास परीक्षा'),
              trailing: LucideIcons.arrowRight,
              onTap: widget.onPractise!,
            ),
        ]),
        if (p.description != null) ...[
          _LinkButton(
            icon: _about ? LucideIcons.chevronUp : LucideIcons.chevronDown,
            iconColor: const Color(0xFF334155),
            label: tr('About this exam', 'यो परीक्षाबारे'),
            color: const Color(0xFF334155),
            onTap: () => setState(() => _about = !_about),
          ),
          AnimatedSize(
            duration: const Duration(milliseconds: 200),
            alignment: Alignment.topCenter,
            child: _about
                ? Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(p.description!, style: const TextStyle(fontSize: 14, height: 1.6, color: Color(0xFF334155))),
                  )
                : const SizedBox(width: double.infinity),
          ),
        ],
      ]),
    );
  }
}

class _LinkButton extends StatelessWidget {
  const _LinkButton({required this.icon, required this.label, required this.onTap, this.iconColor = Brand.ink, this.trailing, this.color = Brand.ink});
  final IconData icon;
  final Color iconColor;
  final String label;
  final IconData? trailing;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Icon(icon, size: 16, color: iconColor),
            const SizedBox(width: 6),
            Text(label, style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: color)),
            if (trailing != null) ...[const SizedBox(width: 5), Icon(trailing, size: 14, color: color)],
          ]),
        ),
      );
}

/// The exam's stages as stops on a dashed road (`.sy-path`), in a white card.
class SyllabusStagePath extends StatelessWidget {
  const SyllabusStagePath({super.key, required this.stages});
  final List<SyllabusStage> stages;

  static IconData _icon(String name) {
    final n = name.toLowerCase();
    if (n.contains('interview')) return LucideIcons.messagesSquare;
    if (RegExp(r'physical|fitness|running|race').hasMatch(n)) return LucideIcons.footprints;
    if (RegExp(r'medical|health check').hasMatch(n)) return LucideIcons.stethoscope;
    if (RegExp(r'computer|practical|typing').hasMatch(n)) return LucideIcons.monitor;
    if (RegExp(r'written|paper|exam|test').hasMatch(n)) return LucideIcons.penLine;
    return LucideIcons.fileText;
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(26),
        border: Border.all(color: Brand.slate200, width: 1.5),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(tr('Your road to the job', 'जागिरसम्मको बाटो'), style: Fonts.display(20, weight: FontWeight.w600)),
        const SizedBox(height: 16),
        for (var i = 0; i < stages.length; i++) _stop(i),
      ]),
    );
  }

  Widget _stop(int i) {
    final st = stages[i];
    final c = st.name.indexOf(':');
    final head = c > 0 && c < 40 ? st.name.substring(0, c).trim() : st.name;
    final rest = c > 0 && c < 40 ? st.name.substring(c + 1).trim() : '';
    final last = i == stages.length - 1;
    final tint = examTints[i % examTints.length];
    final ink = examInks[i % examInks.length];
    return IntrinsicHeight(
      child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        SizedBox(
          width: 52,
          child: Column(children: [
            Container(
              width: 48,
              height: 48,
              margin: const EdgeInsets.only(right: 3, bottom: 3),
              decoration: popBox(color: tint, radius: 99, shadow: 3),
              child: Icon(_icon(st.name), size: 20, color: Brand.ink),
            ),
            if (!last) Expanded(child: CustomPaint(painter: _RoadPainter(), child: const SizedBox(width: 3))),
          ]),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Padding(
            padding: EdgeInsets.only(top: 2, bottom: last ? 0 : 18),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Text(tr('STEP ${i + 1}', 'चरण ${trNum(i + 1)}'), style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, letterSpacing: 0.6, color: ink)),
                if (last) ...[const SizedBox(width: 5), Icon(LucideIcons.flag, size: 13, color: ink)],
              ]),
              const SizedBox(height: 2),
              Text(head, style: Fonts.display(15.5, weight: FontWeight.w600, height: 1.3, spacing: 0)),
              if (rest.isNotEmpty) ...[
                const SizedBox(height: 2),
                Text(rest, style: const TextStyle(fontSize: 13, height: 1.4, color: Color(0xFF475569))),
              ],
              if (st.fullMarks != null) ...[
                const SizedBox(height: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(99),
                    border: Border.all(color: Brand.slate200),
                  ),
                  child: Row(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
                    Text('${st.fullMarks}', style: Fonts.display(15, spacing: 0)),
                    const SizedBox(width: 4),
                    const Text('marks', style: TextStyle(fontSize: 12, color: Color(0xFF475569))),
                  ]),
                ),
              ],
            ]),
          ),
        ),
      ]),
    );
  }
}

class _RoadPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = const Color(0xFFB8C0CC)
      ..strokeWidth = 3;
    final x = size.width / 2 - 1.5;
    for (double y = 4; y < size.height; y += 10) {
      canvas.drawLine(Offset(x, y), Offset(x, math.min(y + 5, size.height)), p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

const _roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

/// One paper (`.sy-paper`): roman badge, name, type pill, time bar and a marks ring;
/// tap to open the unit checklist. Open papers get an ink outline and hard shadow.
class SyllabusPaperCard extends StatefulWidget {
  const SyllabusPaperCard({
    super.key,
    required this.post,
    required this.paperIndex,
    required this.tint,
    required this.practiceFor,
    this.initiallyOpen = false,
  });
  final SyllabusPost post;
  final int paperIndex;
  final Color tint;
  final bool initiallyOpen;

  /// Practice action for a unit, or null when there is no practice set for it.
  final VoidCallback? Function(SyllabusChapter) practiceFor;

  @override
  State<SyllabusPaperCard> createState() => _SyllabusPaperCardState();
}

class _SyllabusPaperCardState extends State<SyllabusPaperCard> {
  late bool _open = widget.initiallyOpen;

  @override
  Widget build(BuildContext context) {
    final post = widget.post;
    final pi = widget.paperIndex;
    final pp = post.papers[pi];
    final store = SyllabusProgress.instance;
    final tint = examTints[pi % examTints.length];
    final ink = examInks[pi % examInks.length];
    final maxMinutes = post.papers.fold<int>(1, (m, x) => math.max(m, x.minutes ?? 0));
    final done = pp.chapters.where((c) => store.isDone(SyllabusProgress.keyOf(post, pi, c))).length;
    final passPct = (pp.fullMarks ?? 0) > 0 && pp.passMarks != null ? (pp.passMarks! * 100 / pp.fullMarks!).round() : 100;
    final chapterMarks = pp.chapters.fold(0, (s, c) => s + (c.marks ?? 0));
    final denom = math.max(pp.fullMarks ?? 0, chapterMarks);

    return AnimatedContainer(
      duration: const Duration(milliseconds: 180),
      margin: const EdgeInsets.only(right: 4, bottom: 4),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: _open ? Brand.ink : const Color(0xFFE4E7EC), width: _open ? 2 : 1.5),
        boxShadow: _open ? const [BoxShadow(color: Brand.ink, offset: Offset(4, 4))] : null,
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        InkWell(
          borderRadius: BorderRadius.circular(22),
          onTap: () => setState(() => _open = !_open),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 14, 16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Row(children: [
                Transform.rotate(
                  angle: -0.07,
                  child: Container(
                    width: 48,
                    height: 48,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: tint,
                      borderRadius: BorderRadius.circular(15),
                      border: Border.all(color: Brand.ink, width: 2),
                    ),
                    child: Text(pi < _roman.length ? _roman[pi] : '${pi + 1}', style: Fonts.display(19, spacing: 0)),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(child: Text(pp.name, style: Fonts.display(16.5, weight: FontWeight.w600, height: 1.3, spacing: -0.1))),
                AnimatedRotation(
                  turns: _open ? 0.5 : 0,
                  duration: const Duration(milliseconds: 180),
                  child: const Icon(LucideIcons.chevronDown, size: 20, color: Color(0xFF64748B)),
                ),
              ]),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Wrap(spacing: 10, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
                      if (pp.typeLabel.isNotEmpty)
                        Container(
                          height: 24,
                          padding: const EdgeInsets.symmetric(horizontal: 10),
                          decoration: BoxDecoration(color: tint, borderRadius: BorderRadius.circular(99)),
                          child: Center(
                            widthFactor: 1,
                            child: Text(pp.typeLabel, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Brand.ink)),
                          ),
                        ),
                      Text(sylPlural(pp.chapters.length, 'subject'), style: const TextStyle(fontSize: 12.5, color: Color(0xFF475569))),
                      if (done > 0)
                        Row(mainAxisSize: MainAxisSize.min, children: [
                          const Icon(LucideIcons.circleCheck, size: 14, color: Color(0xFF047857)),
                          const SizedBox(width: 4),
                          Text('$done studied', style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF047857))),
                        ]),
                    ]),
                    if (pp.minutes != null) ...[
                      const SizedBox(height: 10),
                      Row(children: [
                        const Icon(LucideIcons.clock, size: 16, color: Color(0xFF64748B)),
                        const SizedBox(width: 8),
                        Expanded(child: SylBar(value: pp.minutes! / maxMinutes, color: ink)),
                        const SizedBox(width: 8),
                        Text(sylTime(pp.minutes!), style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                      ]),
                    ],
                  ]),
                ),
                if (pp.fullMarks != null) ...[
                  const SizedBox(width: 14),
                  Column(children: [
                    SketchRing(
                      value: passPct,
                      size: 72,
                      stroke: 7,
                      color: ink,
                      child: Column(mainAxisSize: MainAxisSize.min, children: [
                        Text('${pp.fullMarks}', style: rcBig(19)),
                        const SizedBox(height: 2),
                        const Text('marks', style: TextStyle(fontSize: 10.5, height: 1, color: Color(0xFF475569))),
                      ]),
                    ),
                    if (pp.passMarks != null)
                      Text('pass ${pp.passMarks}', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                  ]),
                ],
              ]),
            ]),
          ),
        ),
        AnimatedSize(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOut,
          alignment: Alignment.topCenter,
          child: !_open
              ? const SizedBox(width: double.infinity)
              : Padding(
                  padding: const EdgeInsets.fromLTRB(12, 0, 12, 14),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    if (pp.pattern != null) _PatternBox(text: pp.pattern!),
                    for (var i = 0; i < pp.chapters.length; i++)
                      SyllabusUnitRow(
                        chapter: pp.chapters[i],
                        index: i,
                        first: i == 0,
                        doneKey: SyllabusProgress.keyOf(post, pi, pp.chapters[i]),
                        weight: denom > 0 && pp.chapters[i].marks != null ? pp.chapters[i].marks! / denom : null,
                        color: ink,
                        onPractise: widget.practiceFor(pp.chapters[i]),
                      ),
                  ]),
                ),
        ),
      ]),
    );
  }
}

class _PatternBox extends StatefulWidget {
  const _PatternBox({required this.text});
  final String text;

  @override
  State<_PatternBox> createState() => _PatternBoxState();
}

class _PatternBoxState extends State<_PatternBox> {
  bool _open = false;

  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(bottom: 8),
        decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(16)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () => setState(() => _open = !_open),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(children: [
                const Icon(LucideIcons.circleHelp, size: 16, color: Brand.sky500),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(tr('How the questions come', 'प्रश्न कसरी आउँछन्'), style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Brand.ink)),
                ),
                Icon(_open ? LucideIcons.chevronUp : LucideIcons.chevronDown, size: 16, color: const Color(0xFF64748B)),
              ]),
            ),
          ),
          if (_open)
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 0, 14, 12),
              child: Text(widget.text, style: const TextStyle(fontSize: 13.5, height: 1.55, color: Color(0xFF334155))),
            ),
        ]),
      );
}

/// One unit (`.sy-unit`): numbered tick square (tap to mark studied), title, topic
/// count and a marks bar; tap the row to open its notes, topics and practice.
class SyllabusUnitRow extends StatefulWidget {
  const SyllabusUnitRow({
    super.key,
    required this.chapter,
    required this.index,
    required this.doneKey,
    this.first = false,
    this.weight,
    this.color = Brand.sky400,
    this.onPractise,
  });
  final SyllabusChapter chapter;
  final int index;
  final String doneKey;
  final bool first;

  /// Share of the paper's marks (0..1), drawn as a bar.
  final double? weight;
  final Color color;
  final VoidCallback? onPractise;

  @override
  State<SyllabusUnitRow> createState() => _SyllabusUnitRowState();
}

class _SyllabusUnitRowState extends State<SyllabusUnitRow> {
  bool _open = false;

  @override
  Widget build(BuildContext context) {
    final ch = widget.chapter;
    final store = SyllabusProgress.instance;
    final done = store.isDone(widget.doneKey);
    final w = widget.weight;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (!widget.first) const DashedLine(color: Color(0xFFE4E7EC)),
      InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () => setState(() => _open = !_open),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 56),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Row(children: [
              Semantics(
                button: true,
                checked: done,
                label: done ? tr('Studied. Tap to undo', 'पढियो। हटाउन थिच्नुहोस्') : tr('Mark as studied', 'पढेको चिन्ह लगाउनुहोस्'),
                excludeSemantics: true,
                child: InkResponse(
                  radius: 24,
                  onTap: () => store.toggle(widget.doneKey),
                  child: SizedBox(
                    width: 44,
                    height: 44,
                    child: Center(
                      child: AnimatedRotation(
                        turns: done ? -0.011 : 0,
                        duration: const Duration(milliseconds: 180),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 180),
                          width: 30,
                          height: 30,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: done ? const Color(0xFF12A150) : Colors.white,
                            borderRadius: BorderRadius.circular(9),
                            border: Border.all(color: done ? const Color(0xFF12A150) : Brand.slate400, width: 2),
                          ),
                          child: done
                              ? const Icon(LucideIcons.check, size: 16, color: Colors.white)
                              : Text('${ch.number ?? widget.index + 1}',
                                  style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: Color(0xFF475467))),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(ch.title, style: const TextStyle(fontSize: 14.5, height: 1.3, fontWeight: FontWeight.w600, color: Brand.ink)),
                  if (ch.topics.isNotEmpty || done) ...[
                    const SizedBox(height: 3),
                    Text(
                      [if (ch.topics.isNotEmpty) sylPlural(ch.topics.length, 'topic'), if (done) 'studied'].join(' · '),
                      style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                    ),
                  ],
                  if (ch.marks != null && (w ?? 0) > 0) ...[
                    const SizedBox(height: 6),
                    Row(children: [
                      Expanded(child: SylBar(value: w ?? 0, color: widget.color, height: 8)),
                      const SizedBox(width: 8),
                      Text('${ch.marks} marks', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Brand.ink)),
                    ]),
                  ],
                ]),
              ),
              const SizedBox(width: 6),
              AnimatedRotation(
                turns: _open ? 0.5 : 0,
                duration: const Duration(milliseconds: 180),
                child: const Icon(LucideIcons.chevronDown, size: 16, color: Color(0xFF64748B)),
              ),
            ]),
          ),
        ),
      ),
      AnimatedSize(
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOut,
        alignment: Alignment.topCenter,
        child: !_open
            ? const SizedBox(width: double.infinity)
            : Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 4, 14),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  if (ch.notes != null) ...[
                    Text(ch.notes!, style: const TextStyle(height: 1.6, color: Color(0xFF334155), fontSize: 13.5)),
                    const SizedBox(height: 10),
                  ],
                  for (final t in ch.topics) _TopicBlock(topic: t),
                  const SizedBox(height: 4),
                  Wrap(spacing: 10, runSpacing: 10, children: [
                    if (widget.onPractise != null)
                      PopButton(label: tr('Practise this subject', 'यो विषयको अभ्यास'), icon: LucideIcons.sparkles, height: 44, onTap: widget.onPractise),
                    OutlinedButton.icon(
                      onPressed: () => store.toggle(widget.doneKey),
                      style: OutlinedButton.styleFrom(minimumSize: const Size(44, 44), padding: const EdgeInsets.symmetric(horizontal: 16)),
                      icon: Icon(done ? LucideIcons.rotateCcw : LucideIcons.check, size: 16),
                      label: Text(done ? tr('Not studied yet', 'अझै पढिएको छैन') : tr('I studied this', 'मैले यो पढें')),
                    ),
                  ]),
                ]),
              ),
      ),
    ]);
  }
}

/// `.sy-topic`: a small blue diamond, the topic, and its key points.
class _TopicBlock extends StatelessWidget {
  const _TopicBlock({required this.topic});
  final SyllabusTopic topic;

  @override
  Widget build(BuildContext context) {
    final t = topic;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(
          padding: const EdgeInsets.only(top: 5, left: 2, right: 10),
          child: Transform.rotate(
            angle: math.pi / 4,
            child: Container(
              width: 9,
              height: 9,
              decoration: BoxDecoration(borderRadius: BorderRadius.circular(3), border: Border.all(color: Brand.sky500, width: 2)),
            ),
          ),
        ),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t.title, style: const TextStyle(fontWeight: FontWeight.w600, color: Brand.ink, fontSize: 13.5, height: 1.35)),
            if (t.titleNp != null && t.titleNp != t.title)
              Text(t.titleNp!, style: const TextStyle(color: Color(0xFF64748B), fontSize: 12.5)),
            for (final pt in t.keyPoints)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Container(
                    margin: const EdgeInsets.only(top: 8, right: 8),
                    width: 4,
                    height: 4,
                    decoration: const BoxDecoration(color: Brand.slate400, shape: BoxShape.circle),
                  ),
                  Expanded(child: Text(pt, style: const TextStyle(fontSize: 13, height: 1.55, color: Color(0xFF475569)))),
                ]),
              ),
          ]),
        ),
      ]),
    );
  }
}
