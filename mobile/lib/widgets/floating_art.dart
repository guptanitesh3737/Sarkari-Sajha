import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

/// Gently bobs its child up and down (a few px on a slow loop) so the
/// characters feel alive. Stays still when the system asks for reduced motion.
class FloatingArt extends StatefulWidget {
  const FloatingArt({
    super.key,
    required this.child,
    this.distance = 4,
    this.duration = const Duration(milliseconds: 4500),
  });

  final Widget child;

  /// Total travel in logical pixels.
  final double distance;

  /// Length of one full up-and-down loop.
  final Duration duration;

  @override
  State<FloatingArt> createState() => _FloatingArtState();
}

class _FloatingArtState extends State<FloatingArt> with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(vsync: this, duration: widget.duration);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(FloatingArt oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.duration != widget.duration) _controller.duration = widget.duration;
    _sync();
  }

  void _sync() {
    final reduce = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (reduce) {
      if (_controller.isAnimating) _controller.stop();
      _controller.value = 0;
    } else if (!_controller.isAnimating) {
      _controller.repeat();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      child: widget.child,
      builder: (context, child) {
        // Smooth sine wave: starts at rest, rises, falls back.
        final dy = -math.sin(_controller.value * 2 * math.pi) * widget.distance / 2;
        return Transform.translate(offset: Offset(0, dy), child: child);
      },
    );
  }
}

/// A study-buddy character pose from `assets/characters/<pose>.png`, floating gently.
/// Poses: wave, search, think, cheer, read, sleep. Renders [fallback] (nothing by
/// default) if the image is missing.
class CharacterArt extends StatelessWidget {
  const CharacterArt({super.key, required this.pose, this.size = 120, this.fallback});

  final String pose;
  final double size;
  final Widget? fallback;

  @override
  Widget build(BuildContext context) {
    return FloatingArt(
      child: Image.asset(
        'assets/characters/$pose.png',
        width: size,
        height: size,
        fit: BoxFit.contain,
        errorBuilder: (_, _, _) => fallback ?? const SizedBox.shrink(),
      ),
    );
  }
}
