import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import '../theme.dart';

/// Small pill saying where a question comes from: a previous-year / past-paper
/// question ("Asked in: PSC Kharidar 2079") in green, otherwise "Model question"
/// in grey. Shows nothing for questions with no origin (older admin-made sets).
class QuestionOriginTag extends StatelessWidget {
  const QuestionOriginTag({super.key, required this.question});
  final QuizQuestion question;

  @override
  Widget build(BuildContext context) {
    final q = question;
    if (!q.hasOrigin) return const SizedBox.shrink();
    final past = q.isPastPaper;
    final fg = past ? const Color(0xFF027A48) : Brand.grey;
    final bg = past ? Brand.greenBg : Brand.greyBg;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(14)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child: Icon(past ? LucideIcons.scrollText : LucideIcons.lightbulb, size: 13, color: fg),
          ),
          const SizedBox(width: 5),
          Flexible(
            child: Text.rich(
              TextSpan(
                children: past
                    ? [
                        const TextSpan(text: 'Asked in', style: TextStyle(fontWeight: FontWeight.w700)),
                        TextSpan(text: ' / सोधिएको', style: TextStyle(color: fg.withValues(alpha: 0.8))),
                        if (q.askedIn != null) TextSpan(text: ': ${q.askedIn}'),
                      ]
                    : [
                        const TextSpan(text: 'Model question', style: TextStyle(fontWeight: FontWeight.w700)),
                        TextSpan(text: '  ·  नमुना प्रश्न', style: TextStyle(color: fg.withValues(alpha: 0.8))),
                      ],
              ),
              style: TextStyle(color: fg, fontSize: 12, fontWeight: FontWeight.w500, height: 1.3),
            ),
          ),
        ],
      ),
    );
  }
}
