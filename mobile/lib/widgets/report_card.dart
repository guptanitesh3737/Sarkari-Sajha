import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'app_icons.dart';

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

/// Formerly handwriting; in the app it maps onto the plain type scale (20 / 15 / 13).
TextStyle rcHand({double size = 18, Color color = Brand.ink, FontWeight weight = FontWeight.w600}) =>
    TextStyle(
        fontSize: size >= 20 ? 20 : (size <= 16 ? 13 : 15),
        height: 1.35,
        color: color,
        fontWeight: size >= 20 ? weight : FontWeight.w500);

/// Big display number.
TextStyle rcBig(double size, {Color color = Brand.ink}) =>
    TextStyle(fontSize: size, fontWeight: FontWeight.w800, height: 1, letterSpacing: -1, color: color);

/// Dotted "notebook paper" card with an optional strip of washi tape on top.
class RcPaper extends StatelessWidget {
  const RcPaper({super.key, required this.child, this.tape = const Color(0xFFFFD6A8), this.padding = const EdgeInsets.all(18)});
  final Widget child;
  final Color? tape;
  final EdgeInsets padding;

  // Calm app card: white surface, hairline border, no texture. [tape] is kept for API
  // compatibility but no longer drawn (the app is deliberately plainer than the website).
  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Brand.border),
        ),
        padding: padding,
        child: child,
      );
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
  // [color] is kept for API compatibility; tiles are plain white in the app.
  Widget build(BuildContext context) => Material(
        color: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: Brand.border)),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 14, 12, 12),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              SizedBox(height: 28, child: Center(child: top)),
              const SizedBox(height: 6),
              Text(value, style: rcBig(24)),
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
    canvas.drawCircle(
        center,
        r,
        Paint()
          ..color = const Color(0xFFEEF1F5)
          ..style = PaintingStyle.stroke
          ..strokeWidth = stroke);
    if (t <= 0) return;
    final sweep = 2 * math.pi * t;
    final arc = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(Rect.fromCircle(center: center, radius: r), -math.pi / 2, sweep, false, arc);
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
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(shape: BoxShape.circle, color: c.withValues(alpha: 0.1)),
      alignment: Alignment.center,
      child: Text('$pct%', style: TextStyle(color: c, fontWeight: FontWeight.w800, fontSize: size * 0.27, letterSpacing: -0.5)),
    );
  }
}

/// One plain sentence about the result, as a quiet info row. The character
/// ([pose], `assets/characters/<pose>.png`) is only drawn when [character] is true
/// (the app keeps characters for empty states, sign-in and the quiz result).
class Coach extends StatelessWidget {
  const Coach({super.key, required this.pose, required this.text, this.action, this.character = false});
  /// One of: wave, search, think, cheer, read, sleep.
  final String pose;
  final String text;
  final Widget? action;
  final bool character;

  @override
  Widget build(BuildContext context) {
    final line = Text(text, style: const TextStyle(fontSize: 15, height: 1.4, color: Brand.inkSoft));
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      if (character)
        Row(children: [
          Image.asset('assets/characters/$pose.png', width: 56, height: 56),
          const SizedBox(width: 12),
          Expanded(child: line),
        ])
      else
        line,
      if (action != null) ...[const SizedBox(height: 12), action!],
    ]);
  }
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
      (correct, rcGood, 'Right'),
      (wrong, rcLow, 'Wrong'),
      (skipped, rcLeft, 'Left'),
    ];
    return Column(children: [
      ClipRRect(
        borderRadius: BorderRadius.circular(99),
        child: SizedBox(
          height: 8,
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
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: compact ? 4 : 6),
              child: Column(children: [
                Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Text('${p.$1}', style: rcBig(compact ? 18 : 22, color: p.$2 == rcLeft ? Brand.grey : p.$2)),
                ]),
                const SizedBox(height: 3),
                Text(p.$3, style: const TextStyle(fontSize: 13, color: Brand.inkSoft)),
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
                width: 28,
                height: 28,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: on ? Brand.accentInk : Brand.greyBg,
                  border: today && !on ? Border.all(color: Brand.accentInk, width: 1.5) : null,
                ),
                child: on ? const AppIcon(Glyph.check, size: 15, color: Colors.white) : null,
              ),
              const SizedBox(height: 4),
              Text(letters[d.weekday - 1],
                  style: TextStyle(fontSize: 11, fontWeight: today ? FontWeight.w800 : FontWeight.w500, color: today ? Brand.accentInk : Brand.inkSoft)),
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
          Expanded(child: Text(text, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600, letterSpacing: -0.2, color: Brand.ink))),
          ?trailing,
        ]),
      );
}
