import 'dart:math' as math;

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import '../i18n.dart';
import '../theme.dart';
import 'report_card.dart';

/// Small pieces shared by the redesigned Quiz screens (app).

const quizGreen = Color(0xFF027A48);

/// "✓ Attempted · best 78% · 2×" under a set the user has already taken.
class QuizDoneLine extends StatelessWidget {
  const QuizDoneLine(this.p, {super.key});
  final SetProgress p;

  @override
  Widget build(BuildContext context) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(LucideIcons.circleCheck, size: 14, color: Color(0xFF047857)),
          const SizedBox(width: 4),
          Flexible(
            child: Text(
              tr('Attempted · best ${p.best}%${p.count > 1 ? ' · ${p.count}×' : ''}',
                  'दिइसकेको · उच्च ${trNum(p.best)}%${p.count > 1 ? ' · ${trNum(p.count)}×' : ''}'),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF047857)),
            ),
          ),
        ],
      );
}

/// Small "Reattempt" pill (white, ink outline).
class QuizReattemptPill extends StatelessWidget {
  const QuizReattemptPill({super.key});

  @override
  Widget build(BuildContext context) => Container(
        height: 32,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(99),
          border: Border.all(color: Brand.ink, width: 2),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(LucideIcons.rotateCcw, size: 14, color: Brand.ink),
            const SizedBox(width: 5),
            Text(tr('Reattempt', 'फेरि दिनुहोस्'), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Brand.ink)),
          ],
        ),
      );
}

/// Black "Start →" pill for a set not taken yet.
class QuizStartPill extends StatelessWidget {
  const QuizStartPill({super.key});

  @override
  Widget build(BuildContext context) => Container(
        height: 32,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(color: Brand.ink, borderRadius: BorderRadius.circular(99)),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(tr('Start', 'सुरु'), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Colors.white)),
            const SizedBox(width: 5),
            const Icon(LucideIcons.arrowRight, size: 14, color: Colors.white),
          ],
        ),
      );
}

/// `.qz-tick`: green tick sticker pinned to the corner of a finished set.
class QuizTickSticker extends StatelessWidget {
  const QuizTickSticker({super.key});

  @override
  Widget build(BuildContext context) => Transform.rotate(
        angle: -0.14,
        child: Container(
          width: 34,
          height: 34,
          decoration: BoxDecoration(
            color: rcGood,
            shape: BoxShape.circle,
            border: Border.all(color: Colors.white, width: 3),
          ),
          child: const Icon(LucideIcons.check, size: 17, color: Colors.white),
        ),
      );
}

/// Numbered step on the exam page's path (`.qz-step`): ink-outlined dot (green tick
/// when all done), icon + title, a "2 of 5 done" pill and a one-line hint.
class QuizStepHeader extends StatelessWidget {
  const QuizStepHeader({
    super.key,
    required this.step,
    required this.title,
    required this.hint,
    required this.color,
    required this.done,
    required this.total,
    this.icon,
    this.iconColor = Brand.ink,
  });
  final int step;
  final String title;
  final String hint;
  final Color color;
  final int done;
  final int total;
  final IconData? icon;
  final Color iconColor;

  @override
  Widget build(BuildContext context) {
    final all = total > 0 && done >= total;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Wrap(
          spacing: 10,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Container(
              width: 38,
              height: 38,
              margin: const EdgeInsets.only(right: 3, bottom: 3),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: all ? rcGood : color,
                shape: BoxShape.circle,
                border: Border.all(color: Brand.ink, width: 2.5),
                boxShadow: const [BoxShadow(color: Brand.ink, offset: Offset(3, 3))],
              ),
              child: all
                  ? const Icon(LucideIcons.circleCheck, size: 20, color: Colors.white)
                  : Text('$step', style: Fonts.display(16, spacing: 0, height: 1)),
            ),
            Row(mainAxisSize: MainAxisSize.min, children: [
              if (icon != null) ...[Icon(icon, size: 20, color: iconColor), const SizedBox(width: 8)],
              Text(title, style: Fonts.display(19, weight: FontWeight.w600)),
            ]),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
              decoration: BoxDecoration(
                color: done > 0 ? const Color(0xFFECFDF5) : const Color(0xFFF1F5F9),
                borderRadius: BorderRadius.circular(99),
              ),
              child: Text(done > 0 ? '$done of $total done' : '$total ${total == 1 ? 'set' : 'sets'}',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: done > 0 ? const Color(0xFF047857) : const Color(0xFF475569))),
            ),
          ],
        ),
        const SizedBox(height: 4),
        Text(hint, style: const TextStyle(fontSize: 13.5, color: Color(0xFF64748B), height: 1.35)),
      ]),
    );
  }
}

/// Space under a step's cards (the website drops the side rail on phones).
class QuizPathRail extends StatelessWidget {
  const QuizPathRail({super.key, required this.child, this.last = false});
  final Widget child;
  final bool last;

  @override
  Widget build(BuildContext context) => Padding(padding: EdgeInsets.only(bottom: last ? 0 : 28), child: child);
}

/// Tone of the countdown: calm blue, amber at the last quarter (or 5 min), red in the last minute.
Color quizTimerColor(int secondsLeft, int totalSeconds) {
  final left = secondsLeft < 0 ? 0 : secondsLeft;
  final frac = totalSeconds <= 0 ? 0.0 : left / totalSeconds;
  if (left <= 60) return rcLow;
  if (frac <= 0.25 || left <= 300) return rcOk;
  return const Color(0xFF3B8FD6);
}

/// Countdown ring (`TimerRing` on the website): arc of time left with mm:ss inside.
class QuizTimer extends StatelessWidget {
  const QuizTimer({super.key, required this.secondsLeft, required this.totalSeconds, this.size = 56});
  final int secondsLeft;
  final int totalSeconds;
  final double size;

  @override
  Widget build(BuildContext context) {
    final left = secondsLeft < 0 ? 0 : secondsLeft;
    final frac = totalSeconds <= 0 ? 0.0 : (left / totalSeconds).clamp(0.0, 1.0);
    final fg = quizTimerColor(left, totalSeconds);
    final clock = '${(left ~/ 60).toString().padLeft(2, '0')}:${(left % 60).toString().padLeft(2, '0')}';
    return Semantics(
      label: tr('Time remaining $clock', 'बाँकी समय $clock'),
      child: SizedBox(
        width: size,
        height: size,
        child: Stack(alignment: Alignment.center, children: [
          SizedBox.expand(
            child: CircularProgressIndicator(
              value: frac,
              strokeWidth: 5,
              strokeCap: StrokeCap.round,
              color: fg,
              backgroundColor: const Color(0xFFE2E8F0),
            ),
          ),
          Text(clock,
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: fg == rcLow ? rcLow : Brand.ink, fontFeatures: const [FontFeature.tabularFigures()])),
        ]),
      ),
    );
  }
}

/// `.qz-timer-bar`: thin bar of time left in the timer's colour.
class QuizTimerBar extends StatelessWidget {
  const QuizTimerBar({super.key, required this.secondsLeft, required this.totalSeconds});
  final int secondsLeft;
  final int totalSeconds;

  @override
  Widget build(BuildContext context) {
    final frac = totalSeconds <= 0 ? 0.0 : (secondsLeft / totalSeconds).clamp(0.0, 1.0);
    return ClipRRect(
      borderRadius: BorderRadius.circular(99),
      child: Container(
        height: 8,
        color: const Color(0xFFE2E8F0),
        alignment: Alignment.centerLeft,
        child: AnimatedFractionallySizedBox(
          duration: const Duration(seconds: 1),
          widthFactor: frac,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 400),
            decoration: BoxDecoration(color: quizTimerColor(secondsLeft, totalSeconds), borderRadius: BorderRadius.circular(99)),
          ),
        ),
      ),
    );
  }
}

/// One `.qz-dot`: dashed ring when open, solid ink when answered, blue ring on the current one.
class QuizDot extends StatelessWidget {
  const QuizDot({super.key, required this.number, required this.answered, required this.current, required this.onTap, this.flagged = false});
  final int number;
  final bool answered;

  /// Marked for review: amber fill with an amber ring.
  final bool flagged;
  final bool current;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: '${tr('Question', 'प्रश्न')} $number${answered ? tr(', answered', ', उत्तर दिइएको') : ''}${flagged ? tr(', flagged', ', चिन्हित') : ''}',
        child: InkResponse(
          onTap: onTap,
          radius: 24,
          child: Container(
            width: 48,
            height: 48,
            alignment: Alignment.center,
            decoration: current
                ? BoxDecoration(shape: BoxShape.circle, border: Border.all(color: const Color(0xFF3B8FD6), width: 3))
                : null,
            child: CustomPaint(
              painter: answered || flagged ? null : _DashedCircle(),
              child: Container(
                width: 38,
                height: 38,
                alignment: Alignment.center,
                decoration: flagged
                    ? BoxDecoration(
                        shape: BoxShape.circle,
                        color: answered ? Brand.ink : const Color(0xFFFEF3C7),
                        border: Border.all(color: const Color(0xFFF59E0B), width: 3))
                    : answered
                        ? const BoxDecoration(shape: BoxShape.circle, color: Brand.ink)
                        : null,
                child: Text(trNum(number),
                    style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: answered ? Colors.white : Brand.ink)),
              ),
            ),
          ),
        ),
      );
}

/// Key for the dot palette: answered, flagged, not answered.
class QuizLegend extends StatelessWidget {
  const QuizLegend({super.key});

  @override
  Widget build(BuildContext context) {
    Widget item(BoxDecoration d, String label, {bool dashed = false}) => Row(mainAxisSize: MainAxisSize.min, children: [
          dashed
              ? CustomPaint(painter: _DashedCircle(), child: const SizedBox(width: 14, height: 14))
              : Container(width: 14, height: 14, decoration: d),
          const SizedBox(width: 6),
          Text(label, style: const TextStyle(fontSize: 12.5, color: Color(0xFF475569))),
        ]);
    return Wrap(spacing: 14, runSpacing: 6, children: [
      item(const BoxDecoration(shape: BoxShape.circle, color: Brand.ink), tr('Answered', 'उत्तर दिइएको')),
      item(BoxDecoration(shape: BoxShape.circle, color: const Color(0xFFFEF3C7), border: Border.all(color: const Color(0xFFF59E0B), width: 2)),
          tr('Flagged', 'चिन्हित')),
      item(const BoxDecoration(), tr('Not answered', 'उत्तर नदिइएको'), dashed: true),
    ]);
  }
}

/// Row of numbered dots: filled = answered, ringed = this question. Tap a dot to jump.
class QuizPalette extends StatefulWidget {
  const QuizPalette({super.key, required this.count, required this.current, required this.isAnswered, required this.onTap});
  final int count;
  final int current;
  final bool Function(int) isAnswered;
  final ValueChanged<int> onTap;

  @override
  State<QuizPalette> createState() => _QuizPaletteState();
}

class _QuizPaletteState extends State<QuizPalette> {
  static const _w = 50.0;
  final _ctrl = ScrollController();

  @override
  void didUpdateWidget(covariant QuizPalette old) {
    super.didUpdateWidget(old);
    if (old.current != widget.current) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!_ctrl.hasClients) return;
        final view = _ctrl.position.viewportDimension;
        final target = (widget.current * _w - view / 2 + _w / 2).clamp(0.0, _ctrl.position.maxScrollExtent);
        _ctrl.animateTo(target, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
      });
    }
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox(
        height: 56,
        child: ListView.builder(
          controller: _ctrl,
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          itemCount: widget.count,
          itemExtent: _w,
          itemBuilder: (context, i) {
            final on = widget.isAnswered(i);
            final cur = i == widget.current;
            return QuizDot(number: i + 1, answered: on, current: cur, onTap: () => widget.onTap(i));
          },
        ),
      );
}

/// `.qz-dot` border: 2px dashed grey ring.
class _DashedCircle extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final r = size.shortestSide / 2 - 1;
    final c = size.center(Offset.zero);
    final p = Paint()
      ..color = const Color(0xFFCBD5E1)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    const n = 14;
    for (var k = 0; k < n; k++) {
      final a0 = k * 2 * math.pi / n;
      canvas.drawArc(Rect.fromCircle(center: c, radius: r), a0, math.pi / n, false, p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// One traffic-light bar: label, "3/5", and a filled bar in green / amber / red.
class QuizScoreBar extends StatelessWidget {
  const QuizScoreBar({super.key, required this.label, required this.right, required this.total});
  final String label;
  final int right;
  final int total;

  @override
  Widget build(BuildContext context) {
    final pct = total == 0 ? 0 : (right * 100 / total).round();
    final c = rcTone(pct);
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(
            child: Text(label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Brand.ink)),
          ),
          const SizedBox(width: 8),
          Text('$right/$total', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: c)),
        ]),
        const SizedBox(height: 6),
        ClipRRect(
          borderRadius: BorderRadius.circular(99),
          child: Stack(children: [
            Container(height: 12, color: Brand.greyBg),
            TweenAnimationBuilder<double>(
              tween: Tween(begin: 0, end: pct / 100),
              duration: const Duration(milliseconds: 800),
              curve: Curves.easeOutCubic,
              builder: (context, t, _) => FractionallySizedBox(
                alignment: Alignment.centerLeft,
                widthFactor: t,
                child: Container(height: 12, decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(99))),
              ),
            ),
          ]),
        ),
      ]),
    );
  }
}
