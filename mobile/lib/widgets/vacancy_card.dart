import 'package:material_ui/material_ui.dart';

import '../models/json.dart';
import '../models/vacancy.dart';
import '../theme.dart';
import '../utils/dates.dart';
import '../utils/vacancy_role.dart';
import 'vacancies_parts.dart';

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
    final tone = DeadlineTone.of(v);
    final salary = v.salary != null && !isPlaceholder(v.salary) ? v.salary! : null;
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
                RoleAvatar(vacancyRole(v), size: 58, dim: closed),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(
                      v.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 16.5,
                        fontWeight: FontWeight.w800,
                        color: closed ? Brand.inkSoft : Brand.ink,
                        height: 1.25,
                        letterSpacing: -0.2,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Row(children: [
                      const Icon(Icons.account_balance_outlined, size: 14, color: Brand.inkSoft),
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
                        const Icon(Icons.place_outlined, size: 14, color: Brand.inkSoft),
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
                const SizedBox(width: 10),
                DaysLeftBadge(v),
              ]),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 12, 14, 0),
              child: Wrap(spacing: 6, runSpacing: 6, children: [
                if (v.posts != null)
                  FactChip(Icons.event_seat_outlined, '${v.posts} ${v.posts == 1 ? 'seat' : 'seats'}', bg: Brand.tileBlue),
                if (v.level != null) FactChip(Icons.stairs_outlined, shortLevel(v.level!), bg: Brand.tileLav),
                if (who != null) FactChip(Icons.school_outlined, _short(who, 26), bg: Brand.tileMint),
                if (salary != null) FactChip(Icons.payments_outlined, _short(salary, 24), bg: Brand.tilePeach),
              ]),
            ),
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.fromLTRB(14, 0, 4, 0),
              decoration: const BoxDecoration(border: Border(top: BorderSide(color: Brand.border))),
              child: Row(children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(color: tone.bright, shape: BoxShape.circle),
                ),
                const SizedBox(width: 7),
                Expanded(
                  child: Text(
                    closesInWords(v),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: tone.strong),
                  ),
                ),
                trailing ?? SaveVacancyButton(v),
                const Padding(
                  padding: EdgeInsets.only(left: 2, right: 6),
                  child: Icon(Icons.chevron_right_rounded, color: Brand.inkSoft),
                ),
              ]),
            ),
          ]),
        ),
      ),
    );
  }

  static String _short(String s, int max) => s.length > max ? '${s.substring(0, max - 1).trim()}…' : s;
}
