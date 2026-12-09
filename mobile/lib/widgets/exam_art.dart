import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'app_icons.dart';

/// Pastel tints rotated across the syllabus exam cards.
const examTints = [Color(0xFFCFE4FF), Color(0xFFC9F3E1), Color(0xFFFFE0C7), Color(0xFFFFD6E3), Color(0xFFE3F7C4)];

Color examTint(int index) => examTints[index % examTints.length];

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
            child: AppIcon(Glyph.book, size: size * 0.3, color: Brand.ink),
          ),
        ),
      ),
    );
  }
}
