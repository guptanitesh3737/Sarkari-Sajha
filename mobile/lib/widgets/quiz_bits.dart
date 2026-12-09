import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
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
          const Icon(Icons.check_circle_rounded, size: 15, color: quizGreen),
          const SizedBox(width: 4),
          Flexible(
            child: Text(
              'Attempted · best ${p.best}%${p.count > 1 ? ' · ${p.count}×' : ''}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: quizGreen),
            ),
          ),
        ],
      );
}

/// Small "Reattempt" pill.
class QuizReattemptPill extends StatelessWidget {
  const QuizReattemptPill({super.key});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(99),
          border: Border.all(color: Brand.ink, width: 1.4),
        ),
        child: const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.replay_rounded, size: 14, color: Brand.ink),
            SizedBox(width: 4),
            Text('Reattempt', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Brand.ink)),
          ],
        ),
      );
}

/// Black "Start ›" pill for a set not taken yet.
class QuizStartPill extends StatelessWidget {
  const QuizStartPill({super.key});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(color: Brand.ink, borderRadius: BorderRadius.circular(99)),
        child: const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Start', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Colors.white)),
            SizedBox(width: 2),
            Icon(Icons.chevron_right_rounded, size: 16, color: Colors.white),
          ],
        ),
      );
}

/// Numbered step on the exam page's path (1 Past papers → 2 Mocks → ...).
class QuizStepHeader extends StatelessWidget {
  const QuizStepHeader({
    super.key,
    required this.step,
    required this.title,
    required this.hint,
    required this.color,
    required this.done,
    required this.total,
  });
  final int step;
  final String title;
  final String hint;
  final Color color;
  final int done;
  final int total;

  @override
  Widget build(BuildContext context) {
    final all = total > 0 && done >= total;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: all ? rcGood : color,
              shape: BoxShape.circle,
              border: Border.all(color: Brand.ink, width: 2),
              boxShadow: const [BoxShadow(color: Brand.ink, offset: Offset(2, 2))],
            ),
            child: all
                ? const Icon(Icons.check_rounded, size: 18, color: Colors.white)
                : Text('$step', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: Brand.ink)),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800, color: Brand.ink, letterSpacing: -0.2)),
                Text(hint,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft, height: 1.3)),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
            decoration: BoxDecoration(
              color: done > 0 ? Brand.greenBg : Colors.white,
              borderRadius: BorderRadius.circular(99),
              border: Border.all(color: done > 0 ? quizGreen.withValues(alpha: 0.3) : Brand.border),
            ),
            child: Text('$done/$total',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: done > 0 ? quizGreen : Brand.inkSoft)),
          ),
        ],
      ),
    );
  }
}

/// Dotted vertical rail on the left of a step's content, so the steps read as one path.
class QuizPathRail extends StatelessWidget {
  const QuizPathRail({super.key, required this.child, this.last = false});
  final Widget child;
  final bool last;

  @override
  Widget build(BuildContext context) => Stack(
        children: [
          if (!last)
            Positioned(
              left: 16,
              top: 0,
              bottom: 0,
              child: CustomPaint(size: const Size(2, double.infinity), painter: _DashPainter()),
            ),
          Padding(padding: const EdgeInsets.only(left: 40, bottom: 18), child: child),
        ],
      );
}

class _DashPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = const Color(0xFFB8C0CC)
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    for (double y = 2; y < size.height; y += 9) {
      canvas.drawLine(Offset(1, y), Offset(1, math.min(y + 4, size.height)), p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Countdown as a small ring + clock. Calm blue, amber at the last quarter (or 5 min), red in the last minute.
class QuizTimer extends StatelessWidget {
  const QuizTimer({super.key, required this.secondsLeft, required this.totalSeconds});
  final int secondsLeft;
  final int totalSeconds;

  @override
  Widget build(BuildContext context) {
    final left = secondsLeft < 0 ? 0 : secondsLeft;
    final frac = totalSeconds <= 0 ? 0.0 : (left / totalSeconds).clamp(0.0, 1.0);
    final (fg, bg) = left <= 60
        ? (rcLow, Brand.redBg)
        : (frac <= 0.25 || left <= 300)
            ? (rcOk, Brand.amberBg)
            : (Brand.sky500, Brand.sky50);
    final clock = '${(left ~/ 60).toString().padLeft(2, '0')}:${(left % 60).toString().padLeft(2, '0')}';
    return Container(
      padding: const EdgeInsets.fromLTRB(5, 5, 12, 5),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99), border: Border.all(color: fg.withValues(alpha: 0.4))),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        SizedBox(
          width: 26,
          height: 26,
          child: CircularProgressIndicator(
            value: frac,
            strokeWidth: 4,
            strokeCap: StrokeCap.round,
            color: fg,
            backgroundColor: Colors.white,
          ),
        ),
        const SizedBox(width: 7),
        Text(clock,
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: fg, fontFeatures: const [FontFeature.tabularFigures()])),
      ]),
    );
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
  static const _w = 42.0;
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
        height: 48,
        child: ListView.builder(
          controller: _ctrl,
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          itemCount: widget.count,
          itemExtent: _w,
          itemBuilder: (context, i) {
            final on = widget.isAnswered(i);
            final cur = i == widget.current;
            return Semantics(
              button: true,
              label: 'Question ${i + 1}${on ? ', answered' : ''}',
              child: InkResponse(
                onTap: () => widget.onTap(i),
                radius: 22,
                child: Center(
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    width: cur ? 34 : 30,
                    height: cur ? 34 : 30,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: on ? Brand.ink : Colors.white,
                      border: Border.all(color: cur ? rcOrange : (on ? Brand.ink : const Color(0xFFCBD5E1)), width: cur ? 3 : 1.5),
                    ),
                    child: Text('${i + 1}',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: on ? Colors.white : Brand.inkSoft)),
                  ),
                ),
              ),
            );
          },
        ),
      );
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
