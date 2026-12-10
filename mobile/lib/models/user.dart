import 'json.dart';

/// A row from `GET /applications` (the user's saved/tracked vacancies).
class TrackedApplication {
  TrackedApplication({
    required this.id,
    required this.vacancyId,
    required this.status,
    this.appliedAt,
    this.notes,
    this.feePaid = false,
  });
  final String id;
  final String vacancyId;
  final String status;
  final String? appliedAt;
  final String? notes;
  final bool feePaid;

  factory TrackedApplication.fromJson(Json j) => TrackedApplication(
        id: str(j['id']) ?? '',
        vacancyId: str(j['vacancyId']) ?? '',
        status: str(j['status']) ?? 'Bookmarked',
        appliedAt: firstStr([j['appliedAt'], j['createdAt']]),
        notes: str(j['notes']),
        feePaid: j['feePaid'] == true,
      );
}

class UserProfile {
  UserProfile({
    required this.id,
    required this.email,
    this.name,
    this.phone,
    this.province,
    this.district,
    this.qualificationLevel,
    this.fieldOfStudy,
    this.preferredExam,
    this.photoUrl,
    this.dateOfBirth,
    this.age,
    this.municipality,
    this.ward,
    this.institution,
    this.graduationYear,
    this.preferredOrganization,
    this.preferredProvince,
    this.preferredDistrict,
    this.resumeText,
    this.preferredCategories = const [],
  });
  final String id;
  final String email;
  final String? name;
  final String? phone;
  final String? province;
  final String? district;
  final String? qualificationLevel;
  final String? fieldOfStudy;
  final String? preferredExam;

  /// Relative (`/api/avatars/...`) or absolute URL of the profile photo.
  final String? photoUrl;
  final String? dateOfBirth;
  final int? age;
  final String? municipality;
  final String? ward;
  final String? institution;
  final String? graduationYear;
  final String? preferredOrganization;
  final String? preferredProvince;
  final String? preferredDistrict;
  final String? resumeText;
  final List<String> preferredCategories;

  /// Age from the stored age, else from the date of birth.
  int? get effectiveAge {
    if (age != null && age! > 0) return age;
    final d = DateTime.tryParse(dateOfBirth ?? '');
    if (d == null) return null;
    final now = DateTime.now();
    var a = now.year - d.year;
    if (now.month < d.month || (now.month == d.month && now.day < d.day)) a--;
    return a > 0 ? a : null;
  }

  factory UserProfile.fromJson(Json j) => UserProfile(
        id: str(j['id']) ?? '',
        email: str(j['email']) ?? '',
        name: str(j['name']),
        phone: str(j['phone']),
        province: str(j['province']),
        district: str(j['district']),
        qualificationLevel: str(j['qualificationLevel']),
        fieldOfStudy: str(j['fieldOfStudy']),
        preferredExam: str(j['preferredExam']),
        photoUrl: str(j['photoUrl']),
        dateOfBirth: str(j['dateOfBirth']),
        age: intOf(j['age']),
        municipality: str(j['municipality']),
        ward: str(j['ward']),
        institution: str(j['institution']),
        graduationYear: str(j['graduationYear']),
        preferredOrganization: str(j['preferredOrganization']),
        preferredProvince: str(j['preferredProvince']),
        preferredDistrict: str(j['preferredDistrict']),
        resumeText: str(j['resumeText']),
        preferredCategories: strList(j['preferredCategories']),
      );
}
