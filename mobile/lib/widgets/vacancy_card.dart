import 'package:material_ui/material_ui.dart';

import '../models/json.dart';
import '../models/vacancy.dart';
import '../theme.dart';
import '../utils/dates.dart';
import '../utils/vacancy_role.dart';
import 'vacancies_parts.dart';
import 'app_icons.dart';

/// One job at a glance: role picture, what job and where, a calendar-page
/// "days left" badge, then seats / level / who can apply / salary as chips.
class VacancyCard extends StatelessWidget {
  const VacancyCard({
    super.key,
    required this.vacancy,
    required this.onTap,
    this.trailing,
  });
  final Vacancy vacancy;
  final VoidCallback onTap;

  /// Replaces the Save button in the bottom row when given.
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final v = vacancy;
    final closed = v.statusOn() == DeadlineStatus.closed;
    final who = v.qualification != null && !isPlaceholder(v.qualification) ? v.qualification! : null;

    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(Radii.card),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(Radii.card),
            border: Border.all(color: Brand.border),
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 14, 14, 0),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                RoleAvatar(vacancyRole(v), size: 48, dim: closed),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(
                      v.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: closed ? Brand.inkSoft : Brand.ink,
                        height: 1.25,
                        letterSpacing: -0.2,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Row(children: [
                      const AppIcon(Glyph.building, size: 14, color: Brand.inkSoft),
                      const SizedBox(width: 5),
                      Expanded(
                        child: Text(
                          v.displayOrg,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Brand.inkSoft, fontSize: 13),
                        ),
                      ),
                    ]),
                    if (v.district != null || v.province != null) ...[
                      const SizedBox(height: 2),
                      Row(children: [
                        const AppIcon(Glyph.location, size: 14, color: Brand.inkSoft),
                        const SizedBox(width: 5),
                        Expanded(
                          child: Text(
                            v.district ?? v.province!,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(color: Brand.inkSoft, fontSize: 13),
                          ),
                        ),
                      ]),
                    ],
                  ]),
                ),
              ]),
            ),
            if (v.posts != null || who != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                child: Row(children: [
                  if (v.posts != null) MetaText(Glyph.seats, '${v.posts} ${v.posts == 1 ? 'seat' : 'seats'}'),
                  if (v.posts != null && who != null) const SizedBox(width: 14),
                  if (who != null) Flexible(child: MetaText(Glyph.cap, who)),
                ]),
              ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.fromLTRB(14, 6, 4, 6),
              decoration: const BoxDecoration(border: Border(top: BorderSide(color: Brand.border))),
              child: Row(children: [
                DaysLeftBadge(v),
                const Spacer(),
                trailing ?? SaveVacancyButton(v),
                const Padding(
                  padding: EdgeInsets.only(left: 2, right: 6),
                  child: AppIcon(Glyph.chevronRight, color: Brand.inkSoft, size: 20),
                ),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}
