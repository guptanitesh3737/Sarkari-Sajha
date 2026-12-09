import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Hand-made "report card" pieces shared by the redesigned screens (same look as the
/// website Dashboard): dotted paper, washi tape, pencil ring, score stamp, a coach who
/// says the result in one plain sentence, a right/wrong/left strip and week dots.

const rcGood = Color(0xFF12A150);
const rcOk = Color(0xFFE8920C);
const rcLow = Color(0xFFE0453A);
const rcLeft = Color(0xFFB8C0CC);
const rcPaper = Color(0xFFFFFDF8);
const rcOrange = Color(0xFFF97316);

Color rcTone(int pct) => pct >= 70 ? rcGood : (pct >= 40 ? rcOk : rcLow);

/// Handwriting-style text. Uses the bundled platform cursive fallback; keep short.
TextStyle rcHand({double size = 18, Color color = Brand.ink, FontWeight weight = FontWeight.w600}) =>
    TextStyle(fontSize: size, height: 1.3, color: color, fontWeight: weight, fontStyle: FontStyle.italic, letterSpacing: -0.1);

/// Big display number.
TextStyle rcBig(double size, {Color color = Brand.ink}) =>
    TextStyle(fontSize: size, fontWeight: FontWeight.w800, height: 1, letterSpacing: -1, color: color);

/// Dotted "notebook paper" card with an optional strip of washi tape on top.
class RcPaper extends StatelessWidget {
  const RcPaper({super.key, required this.child, this.tape = const Color(0xFFFFD6A8), this.padding = const EdgeInsets.all(18)});
  final Widget child;
  final Color? tape;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Stack(
        clipBehavior: Clip.none,
        children: [
          Container(
            decoration: BoxDecoration(color: rcPaper, borderRadius: BorderRadius.circular(26), boxShadow: Brand.softShadow),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(26),
              child: CustomPaint(painter: _DotsPainter(), child: Padding(padding: padding, child: child)),
            ),
          ),
          if (tape != null)
            Positioned(
              top: -9,
              left: 0,
              right: 0,
              child: Center(
                child: Transform.rotate(
                  angle: -0.05,
                  child: Container(width: 84, height: 22, decoration: BoxDecoration(color: tape!.withValues(alpha: 0.9), borderRadius: BorderRadius.circular(3))),
                ),
              ),
            ),
        ],
      );
}

class _DotsPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()..color = const Color(0x120B1220);
    for (double y = 9; y < size.height; y += 18) {
      for (double x = 9; x < size.width; x += 18) {
        canvas.drawCircle(Offset(x, y), 1, p);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Pastel tile: icon/art on top, big number, one short label.
class RcTile extends StatelessWidget {
  const RcTile({super.key, required this.color, required this.top, required this.value, required this.label, this.onTap});
  final Color color;
  final Widget top;
  final String value;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Material(
        color: color,
        borderRadius: BorderRadius.circular(24),
        child: InkWell(
          borderRadius: BorderRadius.circular(24),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 16, 12, 14),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              SizedBox(height: 52, child: Center(child: top)),
              const SizedBox(height: 4),
              Text(value, style: rcBig(30)),
              const SizedBox(height: 4),
              Text(label, textAlign: TextAlign.center, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Brand.inkSoft)),
            ]),
          ),
        ),
      );
}

/// Pencil-style progress ring: dotted track, thick arc and a faint second line. Animates in.
class SketchRing extends StatelessWidget {
  const SketchRing({super.key, required this.value, this.size = 132, this.color, this.child, this.stroke = 10});
  final int value; // 0..100
  final double size;
  final Color? color;
  final Widget? child;
  final double stroke;

  @override
  Widget build(BuildContext context) {
    final c = color ?? rcTone(value);
    return SizedBox(
      width: size,
      height: size,
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: value.clamp(0, 100) / 100),
        duration: const Duration(milliseconds: 900),
        curve: Curves.easeOutCubic,
        builder: (context, t, kid) => CustomPaint(painter: _RingPainter(t, c, stroke), child: kid),
        child: Center(child: child),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  _RingPainter(this.t, this.color, this.stroke);
  final double t;
  final Color color;
  final double stroke;

  @override
  void paint(Canvas canvas, Size size) {
    final r = size.width / 2 - stroke;
    final center = size.center(Offset.zero);
    final dot = Paint()..color = const Color(0xFFCBD5E1);
    const n = 48;
    for (var i = 0; i < n; i++) {
      final a = 2 * math.pi * i / n;
      canvas.drawCircle(center + Offset(math.cos(a) * r, math.sin(a) * r), 1.2, dot);
    }
    if (t <= 0) return;
    final sweep = 2 * math.pi * t;
    final arc = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(Rect.fromCircle(center: center, radius: r), -math.pi / 2, sweep, false, arc);
    final pencil = Paint()
      ..color = color.withValues(alpha: 0.35)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(Rect.fromCircle(center: center + const Offset(1, -1), radius: r + stroke / 2 + 1.5), -math.pi / 2, sweep, false, pencil);
  }

  @override
  bool shouldRepaint(covariant _RingPainter old) => old.t != t || old.color != color;
}

/// Teacher's stamp with a score, slightly tilted.
class ScoreStamp extends StatelessWidget {
  const ScoreStamp({super.key, required this.pct, this.size = 60});
  final int pct;
  final double size;

  @override
  Widget build(BuildContext context) {
    final c = rcTone(pct);
    return Transform.rotate(
      angle: -0.14,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: c, width: 2.5)),
        padding: const EdgeInsets.all(3),
        child: Container(
          decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: c, width: 1.2)),
          alignment: Alignment.center,
          child: Text('$pct%', style: TextStyle(color: c, fontWeight: FontWeight.w800, fontSize: size * 0.27, letterSpacing: -0.5)),
        ),
      ),
    );
  }
}

/// A character image with a bold outlined speech bubble (one plain sentence).
class Coach extends StatelessWidget {
  const Coach({super.key, required this.pose, required this.text, this.action});
  /// One of: wave, search, think, cheer, read, sleep (`assets/characters/<pose>.png`).
  final String pose;
  final String text;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Image.asset('assets/characters/$pose.png', width: 84, height: 84),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
                decoration: BoxDecoration(
                  color: Colors.white,
                  border: Border.all(color: Brand.ink, width: 2),
                  borderRadius: const BorderRadius.only(
                    topLeft: Radius.circular(20), topRight: Radius.circular(20), bottomRight: Radius.circular(20), bottomLeft: Radius.circular(6)),
                  boxShadow: const [BoxShadow(color: Brand.ink, offset: Offset(4, 4))],
                ),
                child: Text(text, style: rcHand(size: 17)),
              ),
              if (action != null) ...[const SizedBox(height: 12), action!],
            ]),
          ),
        ],
      );
}

/// Pose + sentence for an accuracy, in plain words.
(String, String) coachLine(int correct, int answered, {String? weak}) {
  if (answered == 0) return ('wave', 'Take your first test! I will keep your score here.');
  final acc = (correct * 100 / answered).round();
  final of = '$correct out of $answered right';
  if (weak != null && weak.length > 28) weak = '${weak.substring(0, 28).trim()}…';
  if (acc >= 70) return ('cheer', 'Very good! $of.');
  if (acc >= 40) return ('think', weak == null ? 'Good. $of. Keep going!' : 'Good. $of. Practise $weak a bit more.');
  return ('read', weak == null ? "$of. Don't worry, practise again." : "$of. Don't worry, practise $weak again.");
}

/// Green right / red wrong / grey left, as one bar with three big counts under it.
class AnswerStrip extends StatelessWidget {
  const AnswerStrip({super.key, required this.correct, required this.wrong, required this.skipped, this.compact = false});
  final int correct, wrong, skipped;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final parts = [
      (correct, rcGood, const Color(0xFFECFDF3), Icons.check_rounded, 'Right'),
      (wrong, rcLow, const Color(0xFFFEF3F2), Icons.close_rounded, 'Wrong'),
      (skipped, rcLeft, Brand.greyBg, Icons.remove_rounded, 'Left'),
    ];
    return Column(children: [
      ClipRRect(
        borderRadius: BorderRadius.circular(99),
        child: SizedBox(
          height: 14,
          child: Row(children: [
            for (final p in parts)
              if (p.$1 > 0) Expanded(flex: p.$1, child: Container(color: p.$2)),
            if (correct + wrong + skipped == 0) Expanded(child: Container(color: Brand.greyBg)),
          ]),
        ),
      ),
      const SizedBox(height: 10),
      Row(children: [
        for (final (i, p) in parts.indexed) ...[
          if (i > 0) const SizedBox(width: 8),
          Expanded(
            child: Container(
              padding: EdgeInsets.symmetric(vertical: compact ? 8 : 12),
              decoration: BoxDecoration(color: p.$3, borderRadius: BorderRadius.circular(16)),
              child: Column(children: [
                Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Icon(p.$4, size: compact ? 16 : 20, color: p.$2 == rcLeft ? Brand.grey : p.$2),
                  const SizedBox(width: 4),
                  Text('${p.$1}', style: rcBig(compact ? 18 : 24, color: p.$2 == rcLeft ? Brand.grey : p.$2)),
                ]),
                const SizedBox(height: 3),
                Text(p.$5, style: const TextStyle(fontSize: 12, color: Brand.inkSoft)),
              ]),
            ),
          ),
        ],
      ]),
    ]);
  }
}

/// Last 7 days: orange circle with a tick on days with practice, dashed ring for today.
class WeekDots extends StatelessWidget {
  const WeekDots({super.key, required this.days});
  /// Dates (any time of day) on which the learner practised.
  final Iterable<DateTime> days;

  @override
  Widget build(BuildContext context) {
    String k(DateTime d) => '${d.year}-${d.month}-${d.day}';
    final done = days.map(k).toSet();
    const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    final now = DateTime.now();
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        for (var i = 6; i >= 0; i--)
          Builder(builder: (context) {
            final d = now.subtract(Duration(days: i));
            final on = done.contains(k(d));
            final today = i == 0;
            return Column(children: [
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: on ? rcOrange : Colors.white.withValues(alpha: 0.7),
                  border: today && !on ? Border.all(color: const Color(0xFFFB923C), width: 2) : null,
                  boxShadow: on ? const [BoxShadow(color: Color(0xFFC2410C), offset: Offset(0, 2))] : null,
                ),
                child: on ? const Icon(Icons.check_rounded, size: 18, color: Colors.white) : null,
              ),
              const SizedBox(height: 4),
              Text(letters[d.weekday - 1],
                  style: TextStyle(fontSize: 11, fontWeight: today ? FontWeight.w800 : FontWeight.w500, color: today ? const Color(0xFFC2410C) : Brand.inkSoft)),
            ]);
          }),
      ],
    );
  }
}

/// Section heading used on redesigned screens.
class RcHeading extends StatelessWidget {
  const RcHeading(this.text, {super.key, this.trailing});
  final String text;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 6, 4, 10),
        child: Row(children: [
          Expanded(child: Text(text, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, letterSpacing: -0.3, color: Brand.ink))),
          ?trailing,
        ]),
      );
}
