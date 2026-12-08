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
      );
}
