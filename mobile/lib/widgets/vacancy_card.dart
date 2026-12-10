import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/vacancy.dart';
import '../theme.dart';
import '../utils/dates.dart';
import '../utils/vacancy_role.dart';
import 'report_card.dart';
import 'sky.dart';
import 'vacancies_parts.dart';

/// Picture-first vacancy card, same as the website's VacancyCard: role drawing,
/// title + verified organisation, a calendar-page "days left" badge, four icon chips
/// (who can apply, seats, pay or level, place), then a handwritten deadline line
/// with a round Save button and an ink "Details" pill.
class VacancyCard extends StatelessWidget {
  const VacancyCard({
    super.key,
    required this.vacancy,
    required this.onTap,
    this.trailing,
    this.match,
  });
  final Vacancy vacancy;
  final VoidCallback onTap;

  /// "NN% match" for a signed-in user with a profile.
  final int? match;

  /// Replaces the Save button in the bottom row when given.
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final v = vacancy;
    final closed = v.statusOn() == DeadlineStatus.closed;
    final tone = DeadlineTone.of(v);
    final pay = salaryShort(v.salary);
    final level = v.level == null ? null : shortLevel(v.level!);
    final place = v.province == 'All Nepal' ? 'All Nepal' : (v.province ?? v.district);

    return Container(
      decoration: softCard(color: closed ? const Color(0xFFFBFAF7) : Colors.white),
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          borderRadius: BorderRadius.circular(26),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 14, 14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                RoleAvatar(vacancyRole(v), size: 60, dim: closed),
                const SizedBox(width: 12),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(
                        v.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: Fonts.display(16.5,
                            weight: FontWeight.w600, height: 1.25, spacing: -0.2, color: closed ? const Color(0xFF475569) : Brand.ink),
                      ),
                      const SizedBox(height: 4),
                      Row(children: [
                        const Icon(LucideIcons.shieldCheck, size: 15, color: Color(0xFF059669)),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            v.displayOrg,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(color: Color(0xFF64748B), fontSize: 13),
                          ),
                        ),
                      ]),
                    ]),
                  ),
                ),
                const SizedBox(width: 8),
                DaysLeftBadge(v),
              ]),
              const SizedBox(height: 12),
              Wrap(spacing: 6, runSpacing: 6, children: [
                FactChip(LucideIcons.graduationCap, qualShort(v.qualification), bg: const Color(0xFFE3EEF9), iconColor: const Color(0xFF2563A8)),
                FactChip(LucideIcons.users, tr('${v.posts ?? 1} ${(v.posts ?? 1) == 1 ? 'seat' : 'seats'}', '${trNum(v.posts ?? 1)} पद'),
                    bg: const Color(0xFFDFF1E1), iconColor: const Color(0xFF12803F)),
                if (pay != null)
                  FactChip(LucideIcons.banknote, pay, bg: const Color(0xFFFBE5D8), iconColor: const Color(0xFFC2410C))
                else if (level != null)
                  FactChip(LucideIcons.layers, level, bg: const Color(0xFFFFE9F0), iconColor: const Color(0xFFBE185D)),
                if (place != null) FactChip(LucideIcons.mapPin, place == 'All Nepal' ? tr('All Nepal', 'सबै नेपाल') : place),
              ]),
              const SizedBox(height: 12),
              const DashedLine(),
              const SizedBox(height: 10),
              Row(children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(
                      deadlineLine(v),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: rcHand(size: 15.5, color: closed ? const Color(0xFF64748B) : tone.strong),
                    ),
                    Row(children: [
                      if (v.category != null)
                        Flexible(
                          child: Text(v.category!,
                              maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                        ),
                      if (match != null) ...[
                        const SizedBox(width: 6),
                        _MatchPill(match!),
                      ],
                    ]),
                  ]),
                ),
                const SizedBox(width: 8),
                trailing ?? SaveVacancyButton(v),
                const SizedBox(width: 6),
                InkPill(label: tr('Details', 'विवरण'), trailing: LucideIcons.arrowRight, height: 44, fontSize: 14, onTap: onTap),
              ]),
            ]),
          ),
        ),
      ),
    );
  }
}


class _MatchPill extends StatelessWidget {
  const _MatchPill(this.pct);
  final int pct;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = pct >= 80
        ? (const Color(0xFFECFDF5), const Color(0xFF047857))
        : pct >= 50
            ? (const Color(0xFFFFFBEB), const Color(0xFFB45309))
            : (Brand.slate100, const Color(0xFF475569));
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
      child: Text(tr('$pct% match', '${trNum(pct)}% मिलान'), style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: fg)),
    );
  }
}
