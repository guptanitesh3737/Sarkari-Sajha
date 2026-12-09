import 'package:material_ui/material_ui.dart';

import '../models/syllabus.dart';
import '../theme.dart';
import 'common.dart';
import 'exam_art.dart';
import 'floating_art.dart';
import 'report_card.dart';
import 'syllabus_progress.dart';

/// Building blocks of the redesigned Syllabus screens: illustrated exam cards,
/// the "road to the job" stage path, paper cards and the unit checklist.

String sylPlural(int n, String word) => '$n ${n == 1 ? word : '${word}s'}';

/// 45 → "45 min", 120 → "2 hr", 150 → "2 hr 30 min".
String sylTime(int minutes) {
  if (minutes < 60) return '$minutes min';
  final h = minutes ~/ 60, m = minutes % 60;
  return m == 0 ? '$h hr' : '$h hr $m min';
}

int sylTotalMinutes(SyllabusPost p) => p.papers.fold(0, (s, pp) => s + (pp.minutes ?? 0));

IconData sylPaperIcon(String? type) => switch (type) {
      'objective_mcq' => Icons.checklist_rounded,
      'subjective' || 'subjective_written' => Icons.edit_note_rounded,
      'practical' => Icons.keyboard_alt_outlined,
      'interview' => Icons.record_voice_over_outlined,
      _ => Icons.description_outlined,
    };

/// Darker shade of a pastel tint, for text/icons drawn on it.
Color sylDeep(Color tint) => Color.lerp(tint, Brand.ink, 0.55)!;

/// Small rounded chip: icon + one or two words.
class SylChip extends StatelessWidget {
  const SylChip({super.key, required this.icon, required this.text, this.bg = Brand.sky50, this.fg = Brand.ink});
  final IconData icon;
  final String text;
  final Color bg;
  final Color fg;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 15, color: fg),
          const SizedBox(width: 5),
          Flexible(
            child: Text(text,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: fg)),
          ),
        ]),
      );
}

/// Thin rounded progress bar.
class SylBar extends StatelessWidget {
  const SylBar({super.key, required this.value, this.color = rcGood, this.height = 8, this.track = const Color(0xFFEDF1F6)});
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
          child: FractionallySizedBox(
            widthFactor: value.clamp(0.0, 1.0),
            child: Container(decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(99))),
          ),
        ),
      );
}

// ---------------------------------------------------------------- exam picker

/// Big illustrated card for one exam on the Syllabus list.
class SyllabusExamCard extends StatelessWidget {
  const SyllabusExamCard({super.key, required this.post, required this.tint, required this.onTap});
  final SyllabusPost post;
  final Color tint;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final p = post;
    final minutes = sylTotalMinutes(p);
    final (done, total) = SyllabusProgress.instance.countFor(p);
    final radius = BorderRadius.circular(Radii.card);
    final deep = sylDeep(tint);
    return DecoratedBox(
      decoration: BoxDecoration(color: Colors.white, borderRadius: radius, boxShadow: Brand.softShadow),
      child: Material(
        color: Colors.transparent,
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Container(
              color: tint,
              padding: const EdgeInsets.fromLTRB(16, 14, 8, 0),
              child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      if (p.orgShort != null) ...[
                        Pill(p.orgShort!, fg: Brand.ink, bg: Colors.white.withValues(alpha: 0.75)),
                        const SizedBox(height: 8),
                      ],
                      Text(p.title,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.15)),
                      if (p.titleNp != null) ...[
                        const SizedBox(height: 2),
                        Text(p.titleNp!,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 14, color: deep, fontWeight: FontWeight.w600)),
                      ],
                      if (p.level != null) ...[
                        const SizedBox(height: 4),
                        Text(p.level!,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 12, color: Brand.inkSoft)),
                      ],
                    ]),
                  ),
                ),
                const SizedBox(width: 6),
                ExamArt(asset: p.imageAsset, size: 108),
              ]),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
              child: Row(children: [
                Expanded(
                  child: Wrap(spacing: 6, runSpacing: 6, children: [
                    SylChip(icon: Icons.description_outlined, text: sylPlural(p.papers.length, 'paper')),
                    if (p.totalMarks > 0) SylChip(icon: Icons.star_outline_rounded, text: '${p.totalMarks} marks'),
                    if (minutes > 0) SylChip(icon: Icons.schedule_rounded, text: sylTime(minutes)),
                  ]),
                ),
                const SizedBox(width: 8),
                Container(
                  width: 40,
                  height: 40,
                  decoration: const BoxDecoration(color: Brand.ink, shape: BoxShape.circle),
                  child: const Icon(Icons.arrow_forward_rounded, color: Colors.white, size: 20),
                ),
              ]),
            ),
            if (done > 0 && total > 0)
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
                child: Row(children: [
                  Expanded(child: SylBar(value: done / total)),
                  const SizedBox(width: 10),
                  Text('$done of $total studied',
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: rcGood)),
                ]),
              ),
          ]),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- one exam

/// Hero on notebook paper: picture, name, three big numbers and the study ring.
class SyllabusHero extends StatelessWidget {
  const SyllabusHero({super.key, required this.post, required this.tint, this.onPractise});
  final SyllabusPost post;
  final Color tint;
  final VoidCallback? onPractise;

  @override
  Widget build(BuildContext context) {
    final p = post;
    final minutes = sylTotalMinutes(p);
    final (done, total) = SyllabusProgress.instance.countFor(p);
    final pct = total == 0 ? 0 : (done * 100 / total).round();
    final stats = [
      (Icons.description_outlined, '${p.papers.length}', p.papers.length == 1 ? 'Paper' : 'Papers', Brand.tileBlue),
      if (p.totalMarks > 0) (Icons.star_outline_rounded, '${p.totalMarks}', 'Marks', Brand.tilePeach),
      if (minutes > 0)
        (Icons.schedule_rounded, minutes < 60 ? '$minutes' : _hours(minutes), minutes < 60 ? 'Minutes' : 'Hours', Brand.tileMint),
    ];
    return RcPaper(
      padding: const EdgeInsets.fromLTRB(16, 22, 16, 18),
      child: Column(children: [
        Container(
          width: 168,
          height: 168,
          decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
          alignment: Alignment.center,
          child: FloatingArt(distance: 6, child: ExamArt(asset: p.imageAsset, size: 150)),
        ),
        const SizedBox(height: 12),
        if (p.orgShort != null) Pill(p.orgShort!, fg: Brand.ink, bg: tint),
        const SizedBox(height: 8),
        Text(p.name,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.2)),
        if (p.nameNp != null) ...[
          const SizedBox(height: 3),
          Text(p.nameNp!, textAlign: TextAlign.center, style: const TextStyle(fontSize: 15, color: Brand.inkSoft)),
        ],
        if (p.level != null || p.service != null) ...[
          const SizedBox(height: 10),
          Wrap(alignment: WrapAlignment.center, spacing: 6, runSpacing: 6, children: [
            if (p.level != null) SylChip(icon: Icons.workspace_premium_outlined, text: p.level!, bg: Colors.white),
            if (p.service != null) SylChip(icon: Icons.account_balance_outlined, text: p.service!, bg: Colors.white),
          ]),
        ],
        const SizedBox(height: 16),
        Row(children: [
          for (final (i, s) in stats.indexed) ...[
            if (i > 0) const SizedBox(width: 8),
            Expanded(child: _StatBox(icon: s.$1, value: s.$2, label: s.$3, color: s.$4)),
          ],
        ]),
        if (total > 0) ...[
          const SizedBox(height: 16),
          Row(children: [
            SketchRing(
              value: pct,
              size: 78,
              stroke: 8,
              color: done == 0 ? rcLeft : rcGood,
              child: Text('$pct%', style: rcBig(17)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(
                  done == 0
                      ? 'Start with unit 1!'
                      : done == total
                          ? 'All $total units studied!'
                          : 'You studied $done of $total units',
                  style: rcHand(size: 18),
                ),
                const SizedBox(height: 4),
                const Text('Tick a unit below when you finish it.',
                    style: TextStyle(fontSize: 12.5, color: Brand.inkSoft, height: 1.35)),
              ]),
            ),
          ]),
        ],
        if (onPractise != null) ...[
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            height: 50,
            child: FilledButton.icon(
              onPressed: onPractise,
              icon: const Icon(Icons.quiz_outlined, size: 20),
              label: const Text('Practise questions'),
            ),
          ),
        ],
      ]),
    );
  }

  static String _hours(int m) {
    final h = m / 60;
    return h == h.roundToDouble() ? '${h.round()}' : h.toStringAsFixed(1);
  }
}

class _StatBox extends StatelessWidget {
  const _StatBox({required this.icon, required this.value, required this.label, required this.color});
  final IconData icon;
  final String value;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.fromLTRB(6, 12, 6, 10),
        decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(20)),
        child: Column(children: [
          Icon(icon, size: 22, color: Brand.ink),
          const SizedBox(height: 6),
          FittedBox(fit: BoxFit.scaleDown, child: Text(value, style: rcBig(26))),
          const SizedBox(height: 3),
          Text(label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Brand.inkSoft)),
        ]),
      );
}

/// Exam stages drawn as a path of numbered stops ending at the job.
class SyllabusStagePath extends StatelessWidget {
  const SyllabusStagePath({super.key, required this.stages});
  final List<SyllabusStage> stages;

  static const _stopColors = [Color(0xFF5EA9E2), Color(0xFFF59E0B), Color(0xFFA78BFA), Color(0xFFEC4899)];

  @override
  Widget build(BuildContext context) {
    final stops = <Widget>[
      for (var i = 0; i < stages.length; i++)
        _Stop(
          dot: Text('${i + 1}', style: const TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w800)),
          color: _stopColors[i % _stopColors.length],
          title: stages[i].name,
          marks: stages[i].fullMarks,
          last: false,
        ),
      const _Stop(
        dot: Icon(Icons.emoji_events_rounded, color: Colors.white, size: 20),
        color: rcGood,
        title: 'Selected for the job!',
        last: true,
      ),
    ];
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 16, 14, 8),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(Radii.card), boxShadow: Brand.softShadow),
      child: Column(children: stops),
    );
  }
}

class _Stop extends StatelessWidget {
  const _Stop({required this.dot, required this.color, required this.title, this.marks, required this.last});
  final Widget dot;
  final Color color;
  final String title;
  final int? marks;
  final bool last;

  @override
  Widget build(BuildContext context) => IntrinsicHeight(
        child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          SizedBox(
            width: 38,
            child: Column(children: [
              Container(
                width: 38,
                height: 38,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: color,
                  shape: BoxShape.circle,
                  boxShadow: [BoxShadow(color: Color.lerp(color, Brand.ink, 0.35)!, offset: const Offset(0, 3))],
                ),
                child: dot,
              ),
              if (!last) Expanded(child: CustomPaint(painter: _DashPainter(), child: const SizedBox(width: 4))),
            ]),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(top: 8, bottom: last ? 8 : 18),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title,
                    style: TextStyle(
                      fontSize: 14,
                      height: 1.35,
                      color: last ? rcGood : Brand.ink,
                      fontWeight: last ? FontWeight.w800 : FontWeight.w600,
                    )),
                if (marks != null) ...[
                  const SizedBox(height: 6),
                  SylChip(icon: Icons.star_outline_rounded, text: '$marks marks', bg: color.withValues(alpha: 0.16)),
                ],
              ]),
            ),
          ),
        ]),
      );
}

class _DashPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = const Color(0xFFCBD5E1)
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round;
    final x = size.width / 2;
    for (double y = 5; y < size.height - 3; y += 9) {
      canvas.drawLine(Offset(x, y), Offset(x, (y + 4).clamp(0, size.height)), p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// "About this exam" with the text folded to a few lines and a link to the official source.
class SyllabusAboutCard extends StatefulWidget {
  const SyllabusAboutCard({super.key, required this.post});
  final SyllabusPost post;

  @override
  State<SyllabusAboutCard> createState() => _SyllabusAboutCardState();
}

class _SyllabusAboutCardState extends State<SyllabusAboutCard> {
  bool _open = false;

  @override
  Widget build(BuildContext context) {
    final p = widget.post;
    final long = (p.description?.length ?? 0) > 180;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(Radii.card), boxShadow: Brand.softShadow),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (p.description != null) ...[
          Text(p.description!,
              maxLines: _open || !long ? null : 4,
              overflow: _open || !long ? null : TextOverflow.ellipsis,
              style: const TextStyle(height: 1.5, color: Brand.ink, fontSize: 14)),
          if (long)
            TextButton(
              style: TextButton.styleFrom(padding: EdgeInsets.zero, minimumSize: const Size(0, 40)),
              onPressed: () => setState(() => _open = !_open),
              child: Text(_open ? 'Show less' : 'Read more'),
            ),
        ],
        if (p.sourceUrl != null) ...[
          if (p.description != null) const SizedBox(height: 8),
          Material(
            color: Brand.greenBg,
            borderRadius: BorderRadius.circular(Radii.md),
            child: InkWell(
              borderRadius: BorderRadius.circular(Radii.md),
              onTap: () => openUrl(context, p.sourceUrl),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                child: Row(children: [
                  const Icon(Icons.verified_outlined, size: 20, color: Color(0xFF059669)),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(p.sourceName ?? 'Official syllabus',
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Color(0xFF027A48), fontSize: 13, fontWeight: FontWeight.w700)),
                  ),
                  const Icon(Icons.open_in_new_rounded, size: 16, color: Color(0xFF027A48)),
                ]),
              ),
            ),
          ),
        ],
      ]),
    );
  }
}

/// One paper: coloured header with badge, marks/time chips, question pattern and the unit checklist.
class SyllabusPaperCard extends StatelessWidget {
  const SyllabusPaperCard({
    super.key,
    required this.post,
    required this.paperIndex,
    required this.tint,
    required this.practiceFor,
  });
  final SyllabusPost post;
  final int paperIndex;
  final Color tint;

  /// Practice action for a unit, or null when there is no practice set for it.
  final VoidCallback? Function(SyllabusChapter) practiceFor;

  @override
  Widget build(BuildContext context) {
    final pp = post.papers[paperIndex];
    final store = SyllabusProgress.instance;
    final chapterMarks = pp.chapters.fold(0, (s, c) => s + (c.marks ?? 0));
    final denom = [pp.fullMarks ?? 0, chapterMarks].reduce((a, b) => a > b ? a : b);
    final done = pp.chapters.where((c) => store.isDone(SyllabusProgress.keyOf(post, paperIndex, c))).length;
    final deep = sylDeep(tint);
    final chips = [
      if (pp.typeLabel.isNotEmpty) SylChip(icon: sylPaperIcon(pp.type), text: pp.typeLabel),
      if (pp.fullMarks != null) SylChip(icon: Icons.star_outline_rounded, text: '${pp.fullMarks} marks'),
      if (pp.passMarks != null) SylChip(icon: Icons.flag_outlined, text: 'Pass ${pp.passMarks}'),
      if (pp.minutes != null) SylChip(icon: Icons.schedule_rounded, text: sylTime(pp.minutes!)),
    ];
    return Container(
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(Radii.card), boxShadow: Brand.softShadow),
      clipBehavior: Clip.antiAlias,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Container(
          color: tint.withValues(alpha: 0.7),
          padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
          child: Row(children: [
            Container(
              width: 50,
              height: 50,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
                border: Border.all(color: Brand.ink, width: 2),
              ),
              child: pp.number != null
                  ? Text('P${pp.number}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Brand.ink))
                  : Icon(sylPaperIcon(pp.type), color: Brand.ink),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(pp.name,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.25)),
                if (pp.nameNp != null && pp.nameNp != pp.name)
                  Text(pp.nameNp!,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: deep, fontSize: 13, fontWeight: FontWeight.w600)),
              ]),
            ),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 4),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            if (chips.isNotEmpty) Wrap(spacing: 6, runSpacing: 6, children: chips),
            if (pp.pattern != null) ...[
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(14)),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Icon(Icons.lightbulb_outline_rounded, size: 18, color: Brand.sky500),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text.rich(
                      TextSpan(children: [
                        const TextSpan(
                            text: 'How questions come: ', style: TextStyle(fontWeight: FontWeight.w700, color: Brand.ink)),
                        TextSpan(text: pp.pattern),
                      ]),
                      style: const TextStyle(color: Brand.inkSoft, fontSize: 13, height: 1.45),
                    ),
                  ),
                ]),
              ),
            ],
            if (pp.chapters.isNotEmpty) ...[
              const SizedBox(height: 14),
              Row(children: [
                Expanded(
                  child: Text('What to study · ${pp.chapters.length}',
                      style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: Brand.ink)),
                ),
                Text('$done/${pp.chapters.length} done',
                    style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: done > 0 ? rcGood : Brand.inkFaint)),
              ]),
              const SizedBox(height: 6),
              SylBar(value: pp.chapters.isEmpty ? 0 : done / pp.chapters.length, height: 6),
              const SizedBox(height: 4),
              for (var i = 0; i < pp.chapters.length; i++) ...[
                if (i > 0) const Divider(height: 1, color: Brand.border),
                SyllabusUnitRow(
                  chapter: pp.chapters[i],
                  doneKey: SyllabusProgress.keyOf(post, paperIndex, pp.chapters[i]),
                  weight: denom > 0 && pp.chapters[i].marks != null ? pp.chapters[i].marks! / denom : null,
                  onPractise: practiceFor(pp.chapters[i]),
                ),
              ],
            ] else
              const SizedBox(height: 10),
          ]),
        ),
      ]),
    );
  }
}

/// One unit: tick circle, title, a bar for how many marks it carries; tap to open its topics.
class SyllabusUnitRow extends StatefulWidget {
  const SyllabusUnitRow({super.key, required this.chapter, required this.doneKey, this.weight, this.onPractise});
  final SyllabusChapter chapter;
  final String doneKey;

  /// Share of the paper's marks (0..1), drawn as a bar.
  final double? weight;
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
    final hasMore = ch.notes != null || ch.topics.isNotEmpty || widget.onPractise != null;
    final heavy = (w ?? 0) >= 0.25;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: hasMore ? () => setState(() => _open = !_open) : () => store.toggle(widget.doneKey),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Row(children: [
            Semantics(
              button: true,
              checked: done,
              label: done ? 'Studied' : 'Mark as studied',
              child: InkResponse(
                radius: 24,
                onTap: () => store.toggle(widget.doneKey),
                child: SizedBox(
                  width: 44,
                  height: 44,
                  child: Center(
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        color: done ? rcGood : Colors.white,
                        shape: BoxShape.circle,
                        border: Border.all(color: done ? rcGood : const Color(0xFFB8C0CC), width: 2),
                      ),
                      child: done ? const Icon(Icons.check_rounded, size: 18, color: Colors.white) : null,
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 6),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(
                  '${ch.number != null ? '${ch.number}. ' : ''}${ch.title}',
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    color: done ? Brand.inkSoft : Brand.ink,
                    fontSize: 14.5,
                    height: 1.3,
                    decoration: done ? TextDecoration.lineThrough : null,
                    decorationColor: Brand.inkFaint,
                  ),
                ),
                const SizedBox(height: 5),
                if (ch.marks != null)
                  Row(children: [
                    Expanded(
                      child: SylBar(
                        value: w ?? 0,
                        color: heavy ? rcOrange : Brand.sky400,
                        height: 7,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text('${ch.marks} marks',
                        style: TextStyle(
                            fontSize: 12, fontWeight: FontWeight.w700, color: heavy ? const Color(0xFFC2410C) : Brand.inkSoft)),
                  ])
                else if (ch.topics.isNotEmpty)
                  Text(sylPlural(ch.topics.length, 'topic'), style: const TextStyle(fontSize: 12, color: Brand.inkSoft)),
              ]),
            ),
            if (hasMore)
              AnimatedRotation(
                turns: _open ? 0.5 : 0,
                duration: const Duration(milliseconds: 180),
                child: const Padding(
                  padding: EdgeInsets.only(left: 4),
                  child: Icon(Icons.expand_more_rounded, color: Brand.inkSoft),
                ),
              ),
          ]),
        ),
      ),
      AnimatedSize(
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOut,
        alignment: Alignment.topCenter,
        child: !_open
            ? const SizedBox(width: double.infinity)
            : Padding(
                padding: const EdgeInsets.fromLTRB(50, 0, 0, 12),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  if (ch.notes != null)
                    Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(color: Brand.amberBg, borderRadius: BorderRadius.circular(14)),
                      child: Text(ch.notes!, style: const TextStyle(height: 1.5, color: Brand.ink, fontSize: 13.5)),
                    ),
                  for (final t in ch.topics) _TopicBlock(topic: t),
                  if (widget.onPractise != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: FilledButton.tonalIcon(
                        style: FilledButton.styleFrom(minimumSize: const Size(0, 44)),
                        onPressed: widget.onPractise,
                        icon: const Icon(Icons.quiz_outlined, size: 18),
                        label: const Text('Practise this subject'),
                      ),
                    ),
                ]),
              ),
      ),
    ]);
  }
}

class _TopicBlock extends StatelessWidget {
  const _TopicBlock({required this.topic});
  final SyllabusTopic topic;

  @override
  Widget build(BuildContext context) {
    final t = topic;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
      decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(t.title, style: const TextStyle(fontWeight: FontWeight.w700, color: Brand.ink, fontSize: 14)),
        if (t.titleNp != null && t.titleNp != t.title)
          Text(t.titleNp!, style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5)),
        const SizedBox(height: 8),
        if (t.keyPoints.isNotEmpty) BulletList(t.keyPoints) else const SizedBox(height: 4),
      ]),
    );
  }
}
