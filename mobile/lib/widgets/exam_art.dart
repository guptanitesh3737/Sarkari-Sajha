import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Pastel tints rotated across exam cards (the website's syllabus TINTS), each with
/// a stronger "ink" shade for bars, rings and labels drawn on it.
const examTints = [
  Color(0xFFCFE4FF),
  Color(0xFFC9F3E1),
  Color(0xFFFFE0C7),
  Color(0xFFFFD6E3),
  Color(0xFFE3F7C4),
  Color(0xFFE6DCFF),
];
const examInks = [
  Color(0xFF3B7FD0),
  Color(0xFF17985D),
  Color(0xFFE06B1F),
  Color(0xFFD0457A),
  Color(0xFF5D9A12),
  Color(0xFF7A5BD6),
];

Color examTint(int index) => examTints[index % examTints.length];

/// The ink shade that goes with [tint] (falls back to the first one).
Color examInkFor(Color tint) {
  final i = examTints.indexOf(tint);
  return examInks[i < 0 ? 0 : i];
}

/// The exam's character from `assets/exams/<slug>.png`, or a book icon on a
/// soft circle if the picture is not bundled yet.
class ExamArt extends StatelessWidget {
  const ExamArt({super.key, required this.asset, this.size = 104});

  final String asset;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Image.asset(
      asset,
      width: size,
      height: size,
      fit: BoxFit.contain,
      errorBuilder: (_, _, _) => SizedBox(
        width: size,
        height: size,
        child: Center(
          child: Container(
            width: size * 0.62,
            height: size * 0.62,
            decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.7), shape: BoxShape.circle),
            child: Icon(LucideIcons.bookOpen, size: size * 0.3, color: Brand.ink),
          ),
        ),
      ),
    );
  }
}
