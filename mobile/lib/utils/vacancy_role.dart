import 'package:material_ui/material_ui.dart';

import '../models/vacancy.dart';
import '../widgets/floating_art.dart';

/// Character shown on a vacancy, matching `src/components/vacancy/role.ts` on the web.
enum VacancyRole {
  police,
  army,
  bank,
  nurse,
  teacher,
  it,
  engineer,
  agri,
  officer,
}

extension VacancyRoleArt on VacancyRole {
  String get asset => 'assets/illustrations/role_$name.png';

  Color get tint => switch (this) {
    VacancyRole.police => const Color(0xFFE3EEF9),
    VacancyRole.army => const Color(0xFFE4EEDA),
    VacancyRole.bank => const Color(0xFFFFE9F0),
    VacancyRole.nurse => const Color(0xFFDFF1EC),
    VacancyRole.teacher => const Color(0xFFFBE5D8),
    VacancyRole.it => const Color(0xFFE4F2FC),
    VacancyRole.engineer => const Color(0xFFFBF0CF),
    VacancyRole.agri => const Color(0xFFDFF1E1),
    VacancyRole.officer => const Color(0xFFF7E9E1),
  };
}

// Checked in order: the post title wins over the organisation, which wins over the category.
final _rules = <(VacancyRole, RegExp)>[
  (
    VacancyRole.police,
    RegExp(
      r'\b(police|inspector|asi|constable|prahari)\b|प्रहरी',
      caseSensitive: false,
    ),
  ),
  (
    VacancyRole.army,
    RegExp(
      r'\b(army|armed police|apf|sainik|soldier|military)\b|सेना|सशस्त्र',
      caseSensitive: false,
    ),
  ),
  (
    VacancyRole.nurse,
    RegExp(
      r'\b(nurs\w*|health|ha|anm|doctor|medical|pharmac\w*|lab tech\w*|hospital)\b|स्वास्थ्य|नर्स',
      caseSensitive: false,
    ),
  ),
  (
    VacancyRole.teacher,
    RegExp(
      r'\b(teacher|shikshak|lecturer|professor|tsc)\b|शिक्षक',
      caseSensitive: false,
    ),
  ),
  (
    VacancyRole.engineer,
    RegExp(
      r'\b(engineer\w*|overseer|sub-?engineer|surveyor|technician)\b|इन्जिनियर',
      caseSensitive: false,
    ),
  ),
  (
    VacancyRole.it,
    RegExp(
      r'\b(it|computer|software|programmer|ict|data entry|network)\b|कम्प्युटर',
      caseSensitive: false,
    ),
  ),
  (
    VacancyRole.agri,
    RegExp(
      r'\b(agri\w*|krishi|jta|veterinar\w*|livestock|forest\w*)\b|कृषि|पशु|वन',
      caseSensitive: false,
    ),
  ),
  (
    VacancyRole.bank,
    RegExp(
      r'\b(bank\w*|finance|account\w*|chartered|audit\w*|rastra bank|nrb|treasury)\b|बैंक',
      caseSensitive: false,
    ),
  ),
];

const _byCategory = {
  'Security Forces': VacancyRole.police,
  'Health Services': VacancyRole.nurse,
  'Teacher Service (TSC)': VacancyRole.teacher,
  'IT & Engineering': VacancyRole.it,
  'Banking & Finance': VacancyRole.bank,
};

VacancyRole vacancyRole(Vacancy v) {
  final org = [v.organization, v.shortOrg].whereType<String>().join(' ');
  for (final text in [v.title, org]) {
    for (final (role, re) in _rules) {
      if (re.hasMatch(text)) return role;
    }
  }
  return _byCategory[v.category] ?? VacancyRole.officer;
}

/// Rounded tinted tile with the role character peeking up from the bottom.
class RoleAvatar extends StatelessWidget {
  const RoleAvatar(this.role, {super.key, this.size = 56, this.dim = false, this.animate = false});
  final VacancyRole role;
  final double size;
  final bool dim;

  /// Gently bob the character (detail screen); keep false in busy lists.
  final bool animate;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: dim ? 0.7 : 1,
      child: Container(
        width: size,
        height: size,
        clipBehavior: Clip.antiAlias,
        alignment: Alignment.bottomCenter,
        decoration: BoxDecoration(
          color: role.tint,
          borderRadius: BorderRadius.circular(size * 0.32),
        ),
        child: Transform.translate(
          offset: Offset(0, size * 0.05),
          child: _art(),
        ),
      ),
    );
  }

  Widget _art() {
    final img = Image.asset(role.asset, width: size * 1.07, height: size * 1.07);
    return animate ? FloatingArt(distance: size * 0.04, child: img) : img;
  }
}
