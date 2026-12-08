import 'package:material_ui/material_ui.dart';

import '../models/vacancy.dart';
import '../theme.dart';
import '../utils/dates.dart';
import '../utils/vacancy_role.dart';
import 'common.dart';

class VacancyCard extends StatelessWidget {
  const VacancyCard({
    super.key,
    required this.vacancy,
    required this.onTap,
    this.trailing,
  });
  final Vacancy vacancy;
  final VoidCallback onTap;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final v = vacancy;
    final status = v.statusOn();
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  StatusChip(status),
                  const SizedBox(width: 8),
                  if (v.category != null)
                    Flexible(
                      child: Pill(
                        v.category!,
                        fg: Brand.inkSoft,
                        bg: Brand.sky50,
                      ),
                    ),
                  const Spacer(),
                  ?trailing,
                ],
              ),
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  RoleAvatar(
                    vacancyRole(v),
                    dim: status == DeadlineStatus.closed,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          v.title,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            color: Brand.ink,
                            height: 1.3,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            const Icon(
                              Icons.account_balance_outlined,
                              size: 14,
                              color: Brand.inkSoft,
                            ),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                v.displayOrg,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Brand.inkSoft,
                                  fontSize: 13,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 14,
                runSpacing: 6,
                children: [
                  if (v.posts != null)
                    _Meta(
                      Icons.groups_2_outlined,
                      '${v.posts} ${v.posts == 1 ? 'post' : 'posts'}',
                    ),
                  if (v.level != null)
                    _Meta(Icons.stairs_outlined, _shortLevel(v.level!)),
                  _Meta(
                    Icons.event_outlined,
                    deadlineHint(v.deadline),
                    color: status == DeadlineStatus.closingSoon
                        ? Brand.amber
                        : null,
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// "Non-Gazetted First Class (Level 5)" -> "Level 5" when a level number exists.
  static String _shortLevel(String level) {
    final m = RegExp(r'Level\s*\d+', caseSensitive: false).firstMatch(level);
    if (m != null) return m.group(0)!;
    return level.length > 28 ? '${level.substring(0, 26)}…' : level;
  }
}

class _Meta extends StatelessWidget {
  const _Meta(this.icon, this.text, {this.color});
  final IconData icon;
  final String text;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = color ?? Brand.inkSoft;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 15, color: c),
        const SizedBox(width: 4),
        Text(
          text,
          style: TextStyle(fontSize: 13, color: c, fontWeight: FontWeight.w500),
        ),
      ],
    );
  }
}
