import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shared_preferences/shared_preferences.dart';

import '../i18n.dart';
import '../theme.dart';
import '../utils/dates.dart';
import 'report_card.dart';
import 'sky.dart';

/// Pieces of the vacancy detail screen, copied from the website's VacancyDetailPage:
/// pastel fact tiles, "Can I apply?" rows, numbered steps, a document checklist,
/// mini calendar dates and the seat split bar.

/// One key fact for the picture tiles.
class KeyFact {
  const KeyFact(this.icon, this.value, this.label, {this.hint});
  final IconData icon;
  final String value;
  final String label;
  final String? hint;
}

/// Key facts as `.rc-tile` pastel tiles, two per row.
class KeyFactTiles extends StatelessWidget {
  const KeyFactTiles(this.facts, {super.key});
  final List<KeyFact> facts;

  static const colors = [Color(0xFFDFF1E1), Color(0xFFFFE9F0), Color(0xFFE3EEF9), Color(0xFFDFF1E1), Color(0xFFE3EEF9), Color(0xFFFBE5D8)];
  static const ink = [Color(0xFF12803F), Color(0xFFBE185D), Color(0xFF2563A8), Color(0xFF12803F), Color(0xFF2563A8), Color(0xFFC2410C)];

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < facts.length; i += 2) {
      if (i > 0) rows.add(const SizedBox(height: 12));
      rows.add(IntrinsicHeight(
        child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Expanded(child: _tile(i)),
          const SizedBox(width: 12),
          Expanded(child: i + 1 < facts.length ? _tile(i + 1) : const SizedBox.shrink()),
        ]),
      ));
    }
    return Column(children: rows);
  }

  Widget _tile(int i) {
    final f = facts[i];
    final size = f.value.length > 9 ? 20.0 : (f.value.length > 6 ? 24.0 : 32.0);
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 18, 12, 16),
      decoration: BoxDecoration(color: colors[i % colors.length], borderRadius: BorderRadius.circular(24)),
      child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        Icon(f.icon, size: 28, color: ink[i % ink.length]),
        const SizedBox(height: 8),
        FittedBox(fit: BoxFit.scaleDown, child: Text(f.value, maxLines: 1, style: rcBig(size))),
        const SizedBox(height: 6),
        Text(f.label,
            textAlign: TextAlign.center, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
        if (f.hint != null) ...[
          const SizedBox(height: 2),
          Text(f.hint!,
              textAlign: TextAlign.center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 11.5, height: 1.3, color: Color(0xFF64748B))),
        ],
      ]),
    );
  }
}

/// A "Can I apply?" rule.
class CheckRule {
  const CheckRule(this.icon, this.label, this.value, {this.detail, this.ok});
  final IconData icon;
  final String label;
  final String value;
  final String? detail;

  /// Checked against the signed-in user's profile: true fits, false does not, null unknown.
  final bool? ok;
}

/// "Can I apply?" rows: icon square, label + rule, and a dashed "?" circle the
/// reader taps to tick (kept on screen only).
class CheckRules extends StatefulWidget {
  const CheckRules(this.rules, {super.key});
  final List<CheckRule> rules;

  @override
  State<CheckRules> createState() => _CheckRulesState();
}

class _CheckRulesState extends State<CheckRules> {
  final Set<int> _ok = {};

  @override
  Widget build(BuildContext context) {
    bool on(int i) => widget.rules[i].ok ?? _ok.contains(i);
    final all = widget.rules.isNotEmpty && [for (var i = 0; i < widget.rules.length; i++) on(i)].every((b) => b);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      for (final (i, c) in widget.rules.indexed) ...[
        if (i > 0) const SizedBox(height: 8),
        Material(
          color: c.ok == false
              ? const Color(0xFFFFF1F2)
              : on(i)
                  ? const Color(0xFFECFDF5)
                  : Colors.white.withValues(alpha: 0.85),
          borderRadius: BorderRadius.circular(16),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: c.ok != null ? null : () => setState(() => _ok.contains(i) ? _ok.remove(i) : _ok.add(i)),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(12)),
                  child: Icon(c.icon, size: 20, color: Brand.ink),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(c.label, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                    Text(c.value, style: const TextStyle(fontSize: 15, height: 1.3, fontWeight: FontWeight.w600, color: Brand.ink)),
                    if (c.detail != null && c.detail != c.value) ...[
                      const SizedBox(height: 2),
                      Text(c.detail!, style: const TextStyle(fontSize: 13, height: 1.4, color: Color(0xFF475569))),
                    ],
                  ]),
                ),
                const SizedBox(width: 10),
                c.ok == false ? const _NoMark() : _QMark(on: on(i)),
              ]),
            ),
          ),
        ),
      ],
      AnimatedSize(
        duration: const Duration(milliseconds: 220),
        child: all
            ? Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Row(children: [
                  const Icon(LucideIcons.partyPopper, color: rcGood),
                  const SizedBox(width: 10),
                  Expanded(child: Text(tr('Yes! You can apply for this job.', 'हो! तपाईं यो जागिरमा दरखास्त दिन सक्नुहुन्छ।'), style: rcHand(size: 18, color: const Color(0xFF12803F)))),
                ]),
              )
            : const SizedBox(width: double.infinity),
      ),
    ]);
  }
}

/// Red cross: this rule does not fit the profile.
class _NoMark extends StatelessWidget {
  const _NoMark();

  @override
  Widget build(BuildContext context) => Semantics(
        label: tr('Does not fit', 'मिल्दैन'),
        child: Container(
          width: 32,
          height: 32,
          decoration: const BoxDecoration(shape: BoxShape.circle, color: Color(0xFFF43F5E)),
          child: const Icon(LucideIcons.x, size: 17, color: Colors.white),
        ),
      );
}

class _QMark extends StatelessWidget {
  const _QMark({required this.on});
  final bool on;

  @override
  Widget build(BuildContext context) => AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        width: 32,
        height: 32,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: on ? const Color(0xFF12A150) : Colors.transparent,
        ),
        child: on
            ? const Icon(LucideIcons.check, size: 17, color: Colors.white)
            : CustomPaint(
                painter: _DashedCircle(),
                child: const SizedBox(
                  width: 32,
                  height: 32,
                  child: Center(child: Text('?', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF94A3B8)))),
                ),
              ),
      );
}

class _DashedCircle extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = const Color(0xFFCBD5E1)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    final r = Rect.fromLTWH(1, 1, size.width - 2, size.height - 2);
    const n = 14;
    for (var i = 0; i < n; i++) {
      canvas.drawArc(r, i * 2 * 3.14159 / n, 3.14159 / n, false, p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// One "How to apply" step.
class StepItem {
  const StepItem(this.icon, this.title, {this.text, required this.tint, required this.color});
  final IconData icon;
  final String title;
  final String? text;
  final Color tint;
  final Color color;
}

/// Numbered steps (`.vc-step-num` outlined circles) joined by a dashed line,
/// each with a pastel icon square.
class NumberedSteps extends StatelessWidget {
  const NumberedSteps(this.steps, {super.key});
  final List<StepItem> steps;

  @override
  Widget build(BuildContext context) => Column(children: [
        for (final (i, s) in steps.indexed)
          IntrinsicHeight(
            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              SizedBox(
                width: 42,
                child: Column(children: [
                  Container(
                    width: 40,
                    height: 40,
                    alignment: Alignment.center,
                    decoration: popBox(radius: 99, shadow: 2),
                    child: Text('${i + 1}', style: Fonts.display(18, height: 1)),
                  ),
                  if (i < steps.length - 1)
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: CustomPaint(painter: _VDash(), child: const SizedBox(width: 2, height: 16)),
                      ),
                    ),
                ]),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Padding(
                  padding: EdgeInsets.only(bottom: i < steps.length - 1 ? 16 : 0),
                  child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(color: s.tint, borderRadius: BorderRadius.circular(16)),
                      child: Icon(s.icon, size: 22, color: s.color),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.only(top: 2),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(s.title, style: const TextStyle(fontSize: 15.5, height: 1.3, fontWeight: FontWeight.w600, color: Brand.ink)),
                          if (s.text != null) ...[
                            const SizedBox(height: 2),
                            Text(s.text!, style: const TextStyle(fontSize: 13.5, height: 1.5, color: Color(0xFF475569))),
                          ],
                        ]),
                      ),
                    ),
                  ]),
                ),
              ),
            ]),
          ),
      ]);
}

class _VDash extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = const Color(0xFFCBD5E1)
      ..strokeWidth = 2;
    for (double y = 0; y < size.height; y += 7) {
      canvas.drawLine(Offset(size.width / 2, y), Offset(size.width / 2, (y + 4).clamp(0, size.height)), p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// "Papers you need": a green progress bar and tickable rows (`.vc-check`).
class DocChecklist extends StatefulWidget {
  const DocChecklist(this.docs, {super.key, this.storageKey});
  final List<String> docs;

  /// When set, ticks are remembered on this device (the website keeps them in localStorage).
  final String? storageKey;

  @override
  State<DocChecklist> createState() => _DocChecklistState();
}

class _DocChecklistState extends State<DocChecklist> {
  final Set<int> _ready = {};

  @override
  void initState() {
    super.initState();
    final k = widget.storageKey;
    if (k != null) {
      SharedPreferences.getInstance().then((p) {
        final saved = p.getStringList(k) ?? const [];
        if (mounted) setState(() => _ready.addAll(saved.map(int.tryParse).whereType<int>().where((i) => i < widget.docs.length)));
      });
    }
  }

  void _toggle(int i) {
    setState(() => _ready.contains(i) ? _ready.remove(i) : _ready.add(i));
    final k = widget.storageKey;
    if (k != null) SharedPreferences.getInstance().then((p) => p.setStringList(k, [for (final i in _ready) '$i']));
  }

  @override
  Widget build(BuildContext context) {
    final n = widget.docs.length;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        const Icon(LucideIcons.fileText, size: 24, color: Color(0xFF12803F)),
        const SizedBox(width: 8),
        Expanded(child: Text(tr('Papers you need', 'चाहिने कागजात'), style: Fonts.display(20))),
        Text(tr('${_ready.length} of $n ready', '${trNum(n)} मध्ये ${trNum(_ready.length)} तयार'), style: rcHand(size: 16, color: const Color(0xFF12803F))),
      ]),
      const SizedBox(height: 14),
      ClipRRect(
        borderRadius: BorderRadius.circular(99),
        child: SizedBox(
          height: 12,
          child: Stack(children: [
            Container(color: Brand.slate100),
            AnimatedFractionallySizedBox(
              duration: const Duration(milliseconds: 400),
              widthFactor: n == 0 ? 0 : _ready.length / n,
              child: Container(color: const Color(0xFF12A150)),
            ),
          ]),
        ),
      ),
      const SizedBox(height: 8),
      Text(tr('Tap each one when you have it ready.', 'तयार भएपछि हरेकमा थिच्नुहोस्।'), style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
      const SizedBox(height: 10),
      for (final (i, d) in widget.docs.indexed) ...[
        if (i > 0) const SizedBox(height: 8),
        Material(
          color: _ready.contains(i) ? const Color(0xFFE9F7EC) : Brand.slate50,
          borderRadius: BorderRadius.circular(16),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () => _toggle(i),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 52),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                child: Row(children: [
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    width: 28,
                    height: 28,
                    decoration: BoxDecoration(
                      color: _ready.contains(i) ? const Color(0xFF12A150) : Colors.white,
                      borderRadius: BorderRadius.circular(9),
                      border: Border.all(color: _ready.contains(i) ? const Color(0xFF12A150) : Brand.slate400, width: 2),
                    ),
                    child: _ready.contains(i) ? const Icon(LucideIcons.check, size: 16, color: Colors.white) : null,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(d,
                        style: TextStyle(
                            fontSize: 14.5,
                            height: 1.35,
                            fontWeight: FontWeight.w500,
                            color: _ready.contains(i) ? const Color(0xFF065F46) : Brand.ink)),
                  ),
                ]),
              ),
            ),
          ),
        ),
      ],
    ]);
  }
}

/// A tiny calendar page for a date row.
class MiniDate extends StatelessWidget {
  const MiniDate({super.key, required this.date, required this.color, this.done = false});
  final DateTime? date;
  final Color color;
  final bool done;

  static const _m = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  @override
  Widget build(BuildContext context) {
    final d = date;
    return Opacity(
      opacity: done ? 0.55 : 1,
      child: Container(
        width: 46,
        height: 50,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(11),
          border: Border.all(color: Brand.ink, width: 1.5),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(9.5),
          child: Column(children: [
            Container(
              height: 15,
              width: double.infinity,
              color: color,
              alignment: Alignment.center,
              child: Text(d == null ? '' : _m[d.month - 1],
                  style: const TextStyle(fontSize: 9, height: 1, fontWeight: FontWeight.w800, color: Colors.white, letterSpacing: 0.5)),
            ),
            Expanded(
              child: Center(child: Text(d == null ? '?' : '${d.day}', style: Fonts.display(19, height: 1))),
            ),
          ]),
        ),
      ),
    );
  }
}

/// "Important dates" rows with mini calendars; the last date is ringed in the deadline colour.
class DateRows extends StatelessWidget {
  const DateRows(this.items, {super.key, required this.keyColor, this.closed = false});

  /// (label, date, is the deadline row)
  final List<(String, DateTime?, bool)> items;
  final Color keyColor;
  final bool closed;

  @override
  Widget build(BuildContext context) {
    final today = DateTime.now();
    return Column(children: [
      for (final (i, (label, d, isKey)) in items.indexed) ...[
        if (i > 0) const SizedBox(height: 10),
        Builder(builder: (context) {
          final done = d != null && daysUntil(d, today: today) < 0;
          final ring = isKey && !closed;
          return Container(
            padding: const EdgeInsets.all(8),
            decoration: ring
                ? BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: keyColor, width: 2))
                : null,
            child: Row(children: [
              MiniDate(date: d, done: done, color: isKey ? keyColor : const Color(0xFF3E7CC4)),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(label, style: const TextStyle(fontSize: 14.5, height: 1.3, fontWeight: FontWeight.w600, color: Brand.ink)),
                  Text(d == null ? tr('Will be told later', 'पछि जानकारी हुने') : (done ? tr('Done', 'भइसक्यो') : formatDay(d, withYear: true)),
                      style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
                ]),
              ),
              if (done) const Icon(LucideIcons.check, size: 20, color: Color(0xFF12A150)),
            ]),
          );
        }),
      ],
    ]);
  }
}

/// "Who gets the seats": one stacked bar and a two-column legend.
class SeatSplit extends StatelessWidget {
  const SeatSplit(this.quota, {super.key});
  final Map<String, int> quota;

  static const _colors = [Color(0xFF3E7CC4), Color(0xFFE06B8B), Color(0xFFE8920C), Color(0xFF12A150), Color(0xFF8B5CF6), Color(0xFF0EA5A4), Color(0xFF94A3B8)];

  @override
  Widget build(BuildContext context) {
    final entries = quota.entries.where((e) => e.value > 0).toList()..sort((a, b) => b.value.compareTo(a.value));
    String name(String k) => k.isEmpty ? k : k[0].toUpperCase() + k.substring(1);
    return Column(children: [
      Container(
        height: 20,
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(99), border: Border.all(color: Colors.white, width: 2)),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(99),
          child: Row(children: [
            for (final (i, e) in entries.indexed) Expanded(flex: e.value, child: Container(color: _colors[i % _colors.length])),
          ]),
        ),
      ),
      const SizedBox(height: 12),
      for (var r = 0; r < entries.length; r += 2) ...[
        if (r > 0) const SizedBox(height: 8),
        Row(children: [
          for (var k = r; k < r + 2; k++) ...[
            if (k > r) const SizedBox(width: 8),
            Expanded(
              child: k >= entries.length
                  ? const SizedBox.shrink()
                  : Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.85), borderRadius: BorderRadius.circular(12)),
                      child: Row(children: [
                        Container(width: 12, height: 12, decoration: BoxDecoration(color: _colors[k % _colors.length], shape: BoxShape.circle)),
                        const SizedBox(width: 8),
                        Text('${entries[k].value}', style: Fonts.display(17, height: 1)),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(name(entries[k].key),
                              maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12.5, color: Color(0xFF475569))),
                        ),
                      ]),
                    ),
            ),
          ],
        ]),
      ],
    ]);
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
    const style = TextStyle(height: 1.55, color: Color(0xFF1E293B), fontSize: 15);
    return LayoutBuilder(builder: (context, c) {
      final tp = TextPainter(
        text: TextSpan(text: widget.text, style: style),
        maxLines: widget.lines,
        textDirection: Directionality.of(context),
        textScaler: MediaQuery.textScalerOf(context),
      )..layout(maxWidth: c.maxWidth);
      final long = tp.didExceedMaxLines;
      return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(widget.text,
            style: style, maxLines: _open ? null : widget.lines, overflow: _open ? TextOverflow.visible : TextOverflow.ellipsis),
        if (long)
          TextButton(
            style: TextButton.styleFrom(padding: EdgeInsets.zero, minimumSize: const Size(44, 44)),
            onPressed: () => setState(() => _open = !_open),
            child: Text(_open ? tr('Show less', 'कम देखाउनुहोस्') : tr('Read more', 'थप पढ्नुहोस्')),
          ),
      ]);
    });
  }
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

/// `.rc-paper` section with a display-face heading and a coloured Lucide icon.
class PaperSection extends StatelessWidget {
  const PaperSection({super.key, this.title, this.icon, this.iconColor = const Color(0xFFEA580C), required this.child, this.trailing});
  final String? title;
  final IconData? icon;
  final Color iconColor;
  final Widget child;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => RcPaper(
        tape: null,
        padding: const EdgeInsets.all(20),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (title != null) ...[
            Row(children: [
              if (icon != null) ...[Icon(icon, size: 24, color: iconColor), const SizedBox(width: 8)],
              Expanded(child: Text(title!, style: Fonts.display(20))),
              ?trailing,
            ]),
            const SizedBox(height: 16),
          ],
          child,
        ]),
      );
}
