import '../models/user.dart';
import '../models/vacancy.dart';

const qualOrder = ['SEE/SLC', '+2 High School', 'Bachelor Degree', 'Master Degree', 'MPhil/PhD'];

/// How well a vacancy fits a profile, same formula as the website (src/utils/ui.ts):
/// 20 base, +35 qualification, +20 age, +10 province, +14 field; capped at 34 when
/// qualification or age fails.
class MatchResult {
  const MatchResult(this.score, {required this.qualOk, required this.ageOk, required this.provOk, required this.fieldOk});
  final int score;
  final bool qualOk, ageOk, provOk, fieldOk;
}

/// Match % only means something for a signed-in user who told us their study level.
bool canMatch(UserProfile? p) => p != null && (p.qualificationLevel ?? '').isNotEmpty;

MatchResult matchScore(Vacancy v, UserProfile p) {
  final minLevel = v.qualification ?? 'SEE/SLC';
  final want = qualOrder.indexOf(minLevel);
  final qualOk = qualOrder.indexOf(p.qualificationLevel ?? '') >= (want < 0 ? 0 : want);
  final age = p.effectiveAge;
  final ageOk = age == null || (age >= (v.minAge ?? 18) && age <= (v.maxAge ?? 40));
  final provOk = v.province == null || v.province == 'All Nepal' || v.province == p.province;
  final fields = [...v.eligibleFields, v.requiredField ?? ''].join(' ').toLowerCase();
  final words = (p.fieldOfStudy ?? '').toLowerCase().split(RegExp('[^a-z]+')).where((w) => w.length > 3);
  final fieldOk = fields.trim().isEmpty || RegExp('any|all|general').hasMatch(fields) || words.any(fields.contains);
  var score = 20 + (qualOk ? 35 : 0) + (ageOk ? 20 : 0) + (provOk ? 10 : 0) + (fieldOk ? 14 : 0);
  if (!qualOk || !ageOk) score = score > 34 ? 34 : score;
  return MatchResult(score > 99 ? 99 : score, qualOk: qualOk, ageOk: ageOk, provOk: provOk, fieldOk: fieldOk);
}
