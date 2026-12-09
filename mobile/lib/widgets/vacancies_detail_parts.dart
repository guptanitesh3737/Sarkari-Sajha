import 'package:material_ui/material_ui.dart';

import '../models/vacancy.dart';
import '../theme.dart';
import '../utils/dates.dart';
import 'report_card.dart';
import 'vacancies_parts.dart';

/// Pieces of the redesigned vacancy detail screen.

/// Pencil ring that empties as the deadline gets closer, with the days left in the middle.
class DeadlineRing extends StatelessWidget {
  const DeadlineRing(this.v, {super.key, this.size = 118});
  final Vacancy v;
  final double size;

  @override
  Widget build(BuildContext context) {
    final tone = DeadlineTone.of(v);
    final closed = v.statusOn() == DeadlineStatus.closed;
    final left = daysLeftOf(v);
    int pct;
    if (closed || left == null || left < 0) {
      pct = 0;
    } else {
      final start = parseDay(v.startDate) ?? parseDay(v.publishedAt);
      final total = start == null ? 0 : daysUntil(v.deadline!, today: start);
      pct = total > 0 ? (left * 100 / total).round() : (left.clamp(0, 30) * 100 / 30).round();
      pct = pct.clamp(left == 0 ? 3 : 6, 100);
    }
    final String big;
    final String small;
    if (closed) {
      big = 'Closed';
      small = '';
    } else if (left == null) {
      big = '?';
      small = 'no date yet';
    } else if (left == 0) {
      big = 'Today';
      small = 'last day';
    } else {
      big = '$left';
      small = left == 1 ? 'day left' : 'days left';
    }
    return SketchRing(
      value: pct,
      size: size,
      color: tone.bright,
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          FittedBox(fit: BoxFit.scaleDown, child: Text(big, style: rcBig(34, color: tone.strong))),
          if (small.isNotEmpty)
            Text(small, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: tone.strong)),
        ]),
      ),
    );
  }
}

/// One key fact for the picture tiles.
class KeyFact {
  const KeyFact(this.icon, this.value, this.label);
  final IconData icon;
  final String value;
  final String label;
}

/// Key facts as pastel picture tiles, two per row.
class KeyFactTiles extends StatelessWidget {
  const KeyFactTiles(this.facts, {super.key});
  final List<KeyFact> facts;

  static const _colors = [Brand.tileBlue, Brand.tileLav, Brand.tilePeach, Brand.tileMint];
  static const _ink = [Color(0xFF3E7CC4), Color(0xFFC2416B), Color(0xFFC2410C), Color(0xFF2F8A4C)];

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < facts.length; i += 2) {
      if (i > 0) rows.add(const SizedBox(height: 10));
      rows.add(IntrinsicHeight(
        child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Expanded(child: _tile(i)),
          const SizedBox(width: 10),
          Expanded(child: i + 1 < facts.length ? _tile(i + 1) : const SizedBox.shrink()),
        ]),
      ));
    }
    return Column(children: rows);
  }

  Widget _tile(int i) {
    final f = facts[i];
    return RcTile(
      color: _colors[i % _colors.length],
      top: Container(
        width: 48,
        height: 48,
        decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
        child: Icon(f.icon, size: 26, color: _ink[i % _ink.length]),
      ),
      value: f.value,
      label: f.label,
    );
  }
}

/// A row of "more details": small icon, label, then the value.
class DetailRows extends StatelessWidget {
  const DetailRows(this.rows, {super.key});
  final List<(IconData, String, String)> rows;

  @override
  Widget build(BuildContext context) => _WhiteCard(
        child: Column(children: [
          for (final (i, r) in rows.indexed) ...[
            if (i > 0) const Divider(height: 18, color: Brand.border),
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(11)),
                child: Icon(r.$1, size: 18, color: Brand.ink),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(r.$2, style: const TextStyle(fontSize: 12, color: Brand.inkSoft, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text(r.$3, style: const TextStyle(fontWeight: FontWeight.w700, color: Brand.ink, height: 1.35)),
                ]),
              ),
            ]),
          ],
        ]),
      );
}

/// One line of a tick list.
class TickItem {
  const TickItem(this.title, {this.icon, this.detail});
  final String title;
  final String? detail;
  final IconData? icon;
}

/// A checklist the reader ticks themselves ("Can I apply?", "Documents").
/// Ticks are only kept on screen; nothing is sent anywhere.
class TickList extends StatefulWidget {
  const TickList({super.key, required this.items, required this.hint, required this.allDone, this.footer});
  final List<TickItem> items;

  /// Short handwritten instruction at the top.
  final String hint;

  /// Shown once every line is ticked.
  final String allDone;
  final Widget? footer;

  @override
  State<TickList> createState() => _TickListState();
}

class _TickListState extends State<TickList> {
  final Set<int> _done = {};

  @override
  Widget build(BuildContext context) {
    final n = widget.items.length;
    final all = n > 0 && _done.length == n;
    return _WhiteCard(
      padding: const EdgeInsets.fromLTRB(8, 12, 8, 10),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(8, 0, 8, 6),
          child: Row(children: [
            Expanded(child: Text(widget.hint, style: rcHand(size: 16, color: Brand.inkSoft))),
            Text('${_done.length}/$n',
                style: TextStyle(fontWeight: FontWeight.w800, color: all ? rcGood : Brand.inkSoft)),
          ]),
        ),
        for (final (i, it) in widget.items.indexed)
          InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () => setState(() => _done.contains(i) ? _done.remove(i) : _done.add(i)),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 7),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 180),
                    width: 28,
                    height: 28,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: _done.contains(i) ? rcGood : Colors.white,
                      border: Border.all(color: _done.contains(i) ? rcGood : const Color(0xFFB8C0CC), width: 2),
                    ),
                    child: _done.contains(i) ? const Icon(Icons.check_rounded, size: 18, color: Colors.white) : null,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.only(top: 3),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          if (it.icon != null) ...[
                            Icon(it.icon, size: 17, color: Brand.inkSoft),
                            const SizedBox(width: 6),
                          ],
                          Expanded(
                            child: Text(it.title,
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  height: 1.3,
                                  color: Brand.ink,
                                  decoration: _done.contains(i) && it.detail == null ? TextDecoration.lineThrough : null,
                                  decorationColor: Brand.inkSoft,
                                )),
                          ),
                        ]),
                        if (it.detail != null) ...[
                          const SizedBox(height: 2),
                          Text(it.detail!, style: const TextStyle(color: Brand.inkSoft, height: 1.4, fontSize: 13.5)),
                        ],
                      ]),
                    ),
                  ),
                ]),
              ),
            ),
          ),
        if (widget.footer != null) Padding(padding: const EdgeInsets.fromLTRB(8, 4, 8, 4), child: widget.footer),
        AnimatedSize(
          duration: const Duration(milliseconds: 220),
          child: all
              ? Container(
                  margin: const EdgeInsets.fromLTRB(4, 8, 4, 2),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  decoration: BoxDecoration(color: const Color(0xFFECFDF3), borderRadius: BorderRadius.circular(16)),
                  child: Row(children: [
                    const Icon(Icons.celebration_rounded, color: rcGood),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(widget.allDone,
                          style: const TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF027A48))),
                    ),
                  ]),
                )
              : const SizedBox(width: double.infinity),
        ),
      ]),
    );
  }
}

/// Numbered steps in big circles joined by a dotted line.
class NumberedSteps extends StatelessWidget {
  const NumberedSteps(this.steps, {super.key});
  final List<String> steps;

  @override
  Widget build(BuildContext context) => _WhiteCard(
        child: Column(children: [
          for (final (i, s) in steps.indexed)
            IntrinsicHeight(
              child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                SizedBox(
                  width: 36,
                  child: Column(children: [
                    Container(
                      width: 34,
                      height: 34,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: i == steps.length - 1 ? rcOrange : Brand.ink,
                        shape: BoxShape.circle,
                      ),
                      child: Text('${i + 1}',
                          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 16)),
                    ),
                    if (i < steps.length - 1)
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 4),
                          child: CustomPaint(painter: _DashPainter(), child: const SizedBox(width: 2)),
                        ),
                      ),
                  ]),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Padding(
                    padding: EdgeInsets.only(top: 6, bottom: i < steps.length - 1 ? 16 : 2),
                    child: Text(s, style: const TextStyle(height: 1.45, color: Brand.ink, fontSize: 15)),
                  ),
                ),
              ]),
            ),
        ]),
      );
}

class _DashPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = const Color(0xFFB8C0CC)
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    for (double y = 0; y < size.height; y += 7) {
      canvas.drawLine(Offset(size.width / 2, y), Offset(size.width / 2, (y + 3).clamp(0, size.height)), p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Splits application instructions into short steps (by line, else by sentence)
/// and removes any "1." / "-" prefixes.
List<String> splitSteps(String text) {
  List<String> clean(Iterable<String> parts) => parts
      .map((s) => s.trim().replaceFirst(RegExp(r'^(\(?\d+[.)]|[-•*])\s*'), '').trim())
      .where((s) => s.isNotEmpty)
      .toList();
  var steps = clean(text.split(RegExp(r'\n+')));
  if (steps.length < 2) steps = clean(text.split(RegExp(r'(?<=[.!?।])\s+')));
  return steps;
}

/// Seats per group as simple bars.
class QuotaBars extends StatelessWidget {
  const QuotaBars(this.quota, {super.key});
  final Map<String, int> quota;

  @override
  Widget build(BuildContext context) {
    final entries = quota.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
    final max = entries.fold<int>(1, (m, e) => e.value > m ? e.value : m);
    return _WhiteCard(
      child: Column(children: [
        for (final (i, e) in entries.indexed) ...[
          if (i > 0) const SizedBox(height: 10),
          Row(children: [
            SizedBox(
              width: 104,
              child: Text(_titleCase(e.key),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontWeight: FontWeight.w600, color: Brand.ink, fontSize: 13.5)),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: LayoutBuilder(
                builder: (context, c) => Align(
                  alignment: Alignment.centerLeft,
                  child: Container(
                    height: 14,
                    width: (c.maxWidth * e.value / max).clamp(14.0, c.maxWidth),
                    decoration: BoxDecoration(
                      color: KeyFactTiles._ink[i % KeyFactTiles._ink.length].withValues(alpha: 0.75),
                      borderRadius: BorderRadius.circular(99),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            SizedBox(
              width: 32,
              child: Text('${e.value}', textAlign: TextAlign.right, style: rcBig(18)),
            ),
          ]),
        ],
      ]),
    );
  }

  static String _titleCase(String s) => s.isEmpty ? s : s[0].toUpperCase() + s.substring(1);
}

/// Dates from notice to exam, with passed ones filled in.
class DateTrail extends StatelessWidget {
  const DateTrail(this.items, {super.key});
  final List<(String, String?)> items;

  @override
  Widget build(BuildContext context) {
    final today = DateTime.now();
    return _WhiteCard(
      child: Column(children: [
        for (var i = 0; i < items.length; i++)
          Builder(builder: (context) {
            final d = parseDay(items[i].$2)!;
            final past = daysUntil(d, today: today) < 0;
            return IntrinsicHeight(
              child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                SizedBox(
                  width: 22,
                  child: Column(children: [
                    Container(
                      margin: const EdgeInsets.only(top: 3),
                      width: 16,
                      height: 16,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: past ? Brand.ink : Colors.white,
                        border: Border.all(color: Brand.ink, width: 2),
                      ),
                      child: past ? const Icon(Icons.check_rounded, size: 11, color: Colors.white) : null,
                    ),
                    if (i < items.length - 1) Expanded(child: Container(width: 2, color: Brand.border)),
                  ]),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Padding(
                    padding: EdgeInsets.only(bottom: i < items.length - 1 ? 14 : 0),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Expanded(
                        child: Text(items[i].$1,
                            style: TextStyle(color: past ? Brand.inkSoft : Brand.ink, height: 1.3)),
                      ),
                      const SizedBox(width: 8),
                      Text(formatDay(d, withYear: true),
                          style: TextStyle(fontWeight: FontWeight.w700, color: past ? Brand.inkSoft : Brand.ink)),
                    ]),
                  ),
                ),
              ]),
            );
          }),
      ]),
    );
  }
}

/// Text that shows a few lines with a "Read more" toggle.
class ReadMoreText extends StatefulWidget {
  const ReadMoreText(this.text, {super.key, this.lines = 4});
  final String text;
  final int lines;

  @override
  State<ReadMoreText> createState() => _ReadMoreTextState();
}

class _ReadMoreTextState extends State<ReadMoreText> {
  bool _open = false;

  @override
  Widget build(BuildContext context) {
    const style = TextStyle(height: 1.5, color: Brand.ink, fontSize: 15);
    return _WhiteCard(
      child: LayoutBuilder(builder: (context, c) {
        final tp = TextPainter(
          text: TextSpan(text: widget.text, style: style),
          maxLines: widget.lines,
          textDirection: Directionality.of(context),
          textScaler: MediaQuery.textScalerOf(context),
        )..layout(maxWidth: c.maxWidth);
        final long = tp.didExceedMaxLines;
        return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(widget.text,
              style: style,
              maxLines: _open ? null : widget.lines,
              overflow: _open ? TextOverflow.visible : TextOverflow.ellipsis),
          if (long)
            TextButton(
              style: TextButton.styleFrom(padding: EdgeInsets.zero, minimumSize: const Size(44, 40)),
              onPressed: () => setState(() => _open = !_open),
              child: Text(_open ? 'Show less' : 'Read more', style: const TextStyle(fontWeight: FontWeight.w700)),
            ),
        ]);
      }),
    );
  }
}

/// The big "go to the official website" card.
class OfficialLinkCard extends StatelessWidget {
  const OfficialLinkCard({super.key, required this.v, required this.onApply, required this.onNotice});
  final Vacancy v;
  final VoidCallback? onApply;
  final VoidCallback? onNotice;

  @override
  Widget build(BuildContext context) {
    final closed = v.statusOn() == DeadlineStatus.closed;
    final host = Uri.tryParse(v.applyUrl ?? v.noticeUrl ?? '')?.host.replaceFirst('www.', '');
    return Container(
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 18),
      decoration: BoxDecoration(
        color: Brand.ink,
        borderRadius: BorderRadius.circular(Radii.card),
        boxShadow: const [BoxShadow(color: Color(0x330B1220), offset: Offset(0, 6), blurRadius: 18)],
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(closed ? 'Applications have closed' : 'Apply on the official website',
                  style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800, height: 1.2)),
              const SizedBox(height: 4),
              Text(
                closed
                    ? 'You can still read the official notice.'
                    : (host == null || host.isEmpty ? closesInWords(v) : '${closesInWords(v)} · $host'),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 13, height: 1.35),
              ),
            ]),
          ),
          const SizedBox(width: 8),
          Image.asset('assets/illustrations/laptop.png', width: 64, height: 64),
        ]),
        const SizedBox(height: 14),
        if (!closed && onApply != null)
          SizedBox(
            width: double.infinity,
            height: 54,
            child: FilledButton.icon(
              style: FilledButton.styleFrom(
                backgroundColor: rcOrange,
                foregroundColor: Colors.white,
                textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
              ),
              onPressed: onApply,
              icon: const Icon(Icons.open_in_new_rounded),
              label: const Text('Open official website'),
            ),
          ),
        if (onNotice != null) ...[
          if (!closed && onApply != null) const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            height: 48,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                foregroundColor: Colors.white,
                side: const BorderSide(color: Color(0x80FFFFFF), width: 1.4),
              ),
              onPressed: onNotice,
              icon: const Icon(Icons.description_outlined, size: 20),
              label: const Text('Read the official notice'),
            ),
          ),
        ],
      ]),
    );
  }
}

class _WhiteCard extends StatelessWidget {
  const _WhiteCard({required this.child, this.padding = const EdgeInsets.all(16)});
  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: padding,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(Radii.card),
          border: Border.all(color: Brand.border),
        ),
        child: child,
      );
}
