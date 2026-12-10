import '../utils/dates.dart';
import 'json.dart';

class Vacancy {
  Vacancy({
    required this.id,
    required this.slug,
    required this.title,
    this.titleNp,
    required this.organization,
    this.shortOrg,
    this.department,
    this.position,
    this.posts,
    this.level,
    this.category,
    this.province,
    this.district,
    this.employmentType,
    this.qualification,
    this.requiredField,
    this.eligibleFields = const [],
    this.experience,
    this.ageText,
    this.minAge,
    this.maxAge,
    this.quota = const {},
    this.fee,
    this.startDate,
    this.deadlineRaw,
    this.doubleFeeDeadline,
    this.examDate,
    this.salary,
    this.documents = const [],
    this.instructions,
    this.applyUrl,
    this.noticeUrl,
    this.sourceName,
    this.noticeNumber,
    this.description,
    this.syllabusPoints = const [],
    this.publishedAt,
    this.verifiedAt,
    this.verifiedBy,
    this.serverStatus,
    this.views = 0,
    this.saves = 0,
  });

  final String id;
  final String slug;
  final String title;
  final String? titleNp;
  final String organization;
  final String? shortOrg;
  final String? department;
  final String? position;
  final int? posts;
  final String? level;
  final String? category;
  final String? province;
  final String? district;
  final String? employmentType;
  final String? qualification;
  final String? requiredField;
  final List<String> eligibleFields;
  final String? experience;
  final String? ageText;

  /// Age limits used for the match score (`qualifications.minAge/maxAge`).
  final int? minAge;
  final int? maxAge;
  final Map<String, int> quota;
  final int? fee;
  final String? startDate;
  final String? deadlineRaw;
  final String? doubleFeeDeadline;
  final String? examDate;
  final String? salary;
  final List<String> documents;
  final String? instructions;
  final String? applyUrl;
  final String? noticeUrl;
  final String? sourceName;
  final String? noticeNumber;
  final String? description;
  final List<String> syllabusPoints;
  final String? publishedAt;
  final String? verifiedAt;
  final String? verifiedBy;
  final String? serverStatus;
  final int views;
  final int saves;

  DateTime? get deadline => parseDay(deadlineRaw);

  /// Status from the deadline; an editor-expired notice is always closed.
  DeadlineStatus statusOn([DateTime? today]) {
    final s = serverStatus?.toLowerCase();
    if (s == 'expired' || s == 'archived') return DeadlineStatus.closed;
    return deadlineStatus(deadline, today: today);
  }

  String get displayOrg => shortOrg ?? organization;

  factory Vacancy.fromJson(Json j) {
    final id = str(j['id']) ?? '';
    final age = mapOf(j['age_requirement']);
    final limits = mapOf(j['ageLimits']);
    String? ageText = str(age?['description']);
    if (ageText == null) {
      final min = intOf(age?['min'] ?? limits?['min']);
      final maxM = intOf(age?['maxMale'] ?? limits?['maxMale']);
      final maxF = intOf(age?['maxFemale'] ?? limits?['maxFemale']);
      if (min != null && maxM != null) {
        ageText = '$min–$maxM years${maxF != null && maxF != maxM ? ' (female: up to $maxF)' : ''}';
      }
    }
    final quotaRaw = mapOf(j['quotaBreakdown']) ?? mapOf(j['category_requirements']) ?? const {};
    final quota = <String, int>{};
    quotaRaw.forEach((k, v) {
      final n = intOf(v);
      if (n != null && n > 0) quota[k] = n;
    });
    final quals = mapOf(j['qualifications']);
    final syllabus = strList(j['syllabusPoints']);

    return Vacancy(
      id: id,
      slug: str(j['slug']) ?? id,
      title: firstStr([j['title'], j['position']]) ?? 'Untitled vacancy',
      titleNp: str(j['titleNp']),
      organization: firstStr([j['organization'], j['org'], j['shortOrg']]) ?? 'Government of Nepal',
      shortOrg: str(j['shortOrg']),
      department: str(j['department']),
      position: str(j['position']),
      posts: intOf(j['number_of_posts'] ?? j['posts']),
      level: firstStr([j['job_level'], j['level']]),
      category: str(j['category']),
      province: str(j['province']),
      district: str(j['district']),
      employmentType: str(j['employment_type']),
      qualification: firstStr([j['qualification'], j['minQualification'], quals?['minLevel']]),
      requiredField: str(j['required_field']),
      eligibleFields: strList(j['eligibleFields']).isNotEmpty
          ? strList(j['eligibleFields'])
          : strList(quals?['fields']),
      experience: str(j['experience']),
      ageText: ageText,
      minAge: intOf(quals?['minAge'] ?? age?['min'] ?? limits?['min']),
      maxAge: intOf(quals?['maxAge'] ?? age?['maxMale'] ?? limits?['maxMale']),
      quota: quota,
      fee: intOf(j['application_fee'] ?? j['fee']),
      startDate: str(j['application_start_date']),
      deadlineRaw: firstStr([j['application_deadline'], j['deadline']]),
      doubleFeeDeadline: str(j['doubleFeeDeadline']),
      examDate: firstStr([j['exam_date'], j['examDate']]),
      salary: str(j['salary']),
      documents: strList(j['required_documents']),
      instructions: str(j['application_instructions']),
      applyUrl: firstStr([j['applyUrl'], j['official_source_url']]),
      noticeUrl: firstStr([j['officialNoticeUrl'], j['pdfUrl'], j['official_source_url']]),
      sourceName: str(j['official_source_name']),
      noticeNumber: str(j['noticeNumber']),
      description: str(j['description']),
      syllabusPoints: syllabus.isNotEmpty ? syllabus : strList(j['syllabusSummary']),
      publishedAt: firstStr([j['published_at'], j['createdAt']]),
      verifiedAt: str(j['verified_at']),
      verifiedBy: str(j['verified_by']),
      serverStatus: str(j['status']),
      views: intOf(j['viewsCount']) ?? 0,
      saves: intOf(j['savesCount']) ?? 0,
    );
  }
}

/// One page of `GET /vacancies`.
class VacancyPage {
  VacancyPage({
    required this.items,
    required this.total,
    required this.page,
    required this.totalPages,
    this.districts = const [],
    this.organizations = const [],
  });
  final List<Vacancy> items;
  final int total;
  final int page;
  final int totalPages;

  /// Filter options from the API's `facets`.
  final List<String> districts;
  final List<String> organizations;

  bool get hasMore => page < totalPages;

  factory VacancyPage.fromJson(Json j) => VacancyPage(
        items: mapList(j['data']).map(Vacancy.fromJson).toList(),
        total: intOf(j['total']) ?? 0,
        page: intOf(j['page']) ?? 1,
        totalPages: intOf(j['totalPages']) ?? 1,
        districts: strList(mapOf(j['facets'])?['districts']),
        organizations: strList(mapOf(j['facets'])?['organizations']),
      );
}
