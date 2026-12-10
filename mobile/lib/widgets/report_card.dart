import 'dart:math' as math;

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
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

/// Handwriting (Kalam, like the website's `.rc-hand`); keep it to one short line.
TextStyle rcHand({double size = 18, Color color = Brand.ink, FontWeight weight = FontWeight.w700}) =>
    Fonts.hand(size, color: color);

/// Big display number (`.rc-big`: Bricolage 700, tight).
TextStyle rcBig(double size, {Color color = Brand.ink}) =>
    Fonts.display(size, weight: FontWeight.w700, color: color, height: 1, spacing: -0.03 * size);

/// `.rc-paper` shadow: hairline plus a soft drop.
const rcPaperShadow = [
  BoxShadow(color: Color(0x0A0B1220), offset: Offset(0, 1)),
  BoxShadow(color: Color(0x400B1220), blurRadius: 30, spreadRadius: -18, offset: Offset(0, 10)),
];

/// Dotted "notebook paper" card with an optional strip of washi tape on top.
class RcPaper extends StatelessWidget {
  const RcPaper({super.key, required this.child, this.tape = const Color(0xFFFFD6A8), this.padding = const EdgeInsets.all(18)});
  final Widget child;
  final Color? tape;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Stack(
        clipBehavior: Clip.none,
        fit: StackFit.passthrough,
        children: [
          Container(
            decoration: BoxDecoration(color: rcPaper, borderRadius: BorderRadius.circular(26), boxShadow: rcPaperShadow),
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
                child: RcTape(color: tape!),
              ),
            ),
        ],
      );
}

/// Strip of washi tape (`.rc-tape`): tinted, with faint diagonal stripes, tilted -3deg.
class RcTape extends StatelessWidget {
  const RcTape({super.key, this.color = const Color(0xFFFFD6A8), this.width = 84});
  final Color color;
  final double width;

  @override
  Widget build(BuildContext context) => Transform.rotate(
        angle: -0.052,
        child: Container(
          width: width,
          height: 22,
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.9),
            borderRadius: BorderRadius.circular(3),
            boxShadow: const [BoxShadow(color: Color(0x14000000), blurRadius: 2, offset: Offset(0, 1))],
          ),
          child: ClipRRect(borderRadius: BorderRadius.circular(3), child: CustomPaint(painter: _StripesPainter())),
        ),
      );
}

class _StripesPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = const Color(0x59FFFFFF)
      ..strokeWidth = 6 / 1.414;
    for (double x = -size.height; x < size.width + size.height; x += 12 / 1.414 * 1.414) {
      canvas.drawLine(Offset(x, size.height), Offset(x + size.height, 0), p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _DotsPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()..color = const Color(0x140B1220);
    for (double y = 9; y < size.height; y += 18) {
      for (double x = 9; x < size.width; x += 18) {
        canvas.drawCircle(Offset(x, y), 1.1, p);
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
            padding: const EdgeInsets.fromLTRB(12, 18, 12, 16),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              SizedBox(height: 52, child: Center(child: top)),
              const SizedBox(height: 6),
              FittedBox(fit: BoxFit.scaleDown, child: Text(value, maxLines: 1, style: rcBig(30))),
              const SizedBox(height: 4),
              Text(label, textAlign: TextAlign.center, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: Brand.inkSoft)),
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
    return RcStamp(color: c, size: size, child: Text('$pct%', style: Fonts.display(size * 0.27, color: c, height: 1)));
  }
}

/// `.rc-stamp`: tilted double ring in one colour.
class RcStamp extends StatelessWidget {
  const RcStamp({super.key, required this.color, required this.child, this.size = 62});
  final Color color;
  final Widget child;
  final double size;

  @override
  Widget build(BuildContext context) => Transform.rotate(
        angle: -0.14,
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white, border: Border.all(color: color, width: 2.5)),
          padding: const EdgeInsets.all(3),
          child: Container(
            decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: color, width: 1.5)),
            alignment: Alignment.center,
            child: FittedBox(fit: BoxFit.scaleDown, child: Padding(padding: const EdgeInsets.all(4), child: child)),
          ),
        ),
      );
}

/// `.rc-say`: white speech bubble with a thick ink outline and a hard 4px offset shadow.
class RcSay extends StatelessWidget {
  const RcSay({super.key, required this.child, this.padding = const EdgeInsets.fromLTRB(16, 12, 16, 13), this.tailLeft = true});
  final Widget child;
  final EdgeInsets padding;
  final bool tailLeft;

  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(right: 4, bottom: 4),
        padding: padding,
        decoration: BoxDecoration(
          color: Colors.white,
          border: Border.all(color: Brand.ink, width: 2),
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(22),
            topRight: const Radius.circular(22),
            bottomRight: Radius.circular(tailLeft ? 22 : 6),
            bottomLeft: Radius.circular(tailLeft ? 6 : 22),
          ),
          boxShadow: const [BoxShadow(color: Brand.ink, offset: Offset(4, 4))],
        ),
        child: child,
      );
}

/// A character image with a bold outlined speech bubble (one plain sentence).
class Coach extends StatelessWidget {
  const Coach({super.key, required this.pose, required this.text, this.action, this.size = 84, this.disc = true});
  /// One of: wave, search, think, cheer, read, sleep (`assets/characters/<pose>.png`).
  final String pose;
  final String text;
  final Widget? action;
  final double size;

  /// Pale sky disc behind the character, as on the website.
  final bool disc;

  @override
  Widget build(BuildContext context) => Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          SizedBox(
            width: size,
            height: size,
            child: Stack(alignment: Alignment.center, children: [
              if (disc)
                Container(
                  width: size * 0.86,
                  height: size * 0.86,
                  decoration: const BoxDecoration(color: Color(0xFFE4F2FC), shape: BoxShape.circle),
                ),
              Image.asset('assets/characters/$pose.png', width: size, height: size),
            ]),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              RcSay(child: Text(text, style: rcHand(size: 16.5))),
              if (action != null) ...[const SizedBox(height: 12), action!],
            ]),
          ),
        ],
      );
}

/// Pose + sentence for an accuracy, in plain words.
(String, String) coachLine(int correct, int answered, {String? weak}) {
  if (answered == 0) return ('wave', tr('Take your first test! I will keep your score here.', 'पहिलो परीक्षा दिनुहोस्! तपाईंको अंक म यहाँ राख्छु।'));
  final acc = (correct * 100 / answered).round();
  final of = tr('$correct out of $answered right', '${trNum(answered)} मध्ये ${trNum(correct)} सही');
  if (weak != null && weak.length > 28) weak = '${weak.substring(0, 28).trim()}…';
  if (acc >= 70) return ('cheer', tr('Very good! $of.', 'धेरै राम्रो! $of।'));
  if (acc >= 40) return ('think', weak == null ? tr('Good. $of. Keep going!', 'राम्रो। $of। जारी राख्नुहोस्!') : tr('Good. $of. Practise $weak a bit more.', 'राम्रो। $of। $weak अलि बढी अभ्यास गर्नुहोस्।'));
  return ('read', weak == null ? tr("$of. Don't worry, practise again.", '$of। चिन्ता नगर्नुहोस्, फेरि अभ्यास गर्नुहोस्।') : tr("$of. Don't worry, practise $weak again.", '$of। चिन्ता नगर्नुहोस्, $weak फेरि अभ्यास गर्नुहोस्।'));
}

/// Green right / red wrong / grey left, as one bar with three big counts under it.
class AnswerStrip extends StatelessWidget {
  const AnswerStrip({super.key, required this.correct, required this.wrong, required this.skipped, this.compact = false});
  final int correct, wrong, skipped;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final parts = [
      (correct, rcGood, const Color(0xFFECFDF3), LucideIcons.check, tr('Right', 'सही')),
      (wrong, rcLow, const Color(0xFFFEF3F2), LucideIcons.x, tr('Wrong', 'गलत')),
      (skipped, rcLeft, Brand.greyBg, LucideIcons.minus, tr('Left', 'छोडेको')),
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
                child: on ? const Icon(LucideIcons.check, size: 18, color: Colors.white) : null,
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
          Expanded(child: Text(text, style: Fonts.display(19))),
          ?trailing,
        ]),
      );
}
