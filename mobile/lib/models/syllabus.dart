import 'json.dart';

class SyllabusTopic {
  SyllabusTopic({required this.title, this.titleNp, this.keyPoints = const []});
  final String title;
  final String? titleNp;
  final List<String> keyPoints;

  factory SyllabusTopic.fromJson(Json j) => SyllabusTopic(
        title: str(j['title']) ?? 'Topic',
        titleNp: str(j['titleNp']),
        keyPoints: strList(j['keyPoints']),
      );
}

class SyllabusChapter {
  SyllabusChapter({
    required this.title,
    this.titleNp,
    this.number,
    this.marks,
    this.notes,
    this.topics = const [],
    this.practiceQuizSetId,
  });
  final String title;
  final String? titleNp;
  final int? number;
  final int? marks;
  final String? notes;
  final List<SyllabusTopic> topics;
  final String? practiceQuizSetId;

  factory SyllabusChapter.fromJson(Json j) => SyllabusChapter(
        title: str(j['title']) ?? 'Chapter',
        titleNp: str(j['titleNp']),
        number: intOf(j['chapterNumber']),
        marks: intOf(j['weightageMarks']),
        notes: firstStr([j['summaryNotesEn'], j['summaryNotesNp']]),
        topics: mapList(j['topics']).map(SyllabusTopic.fromJson).toList(),
        practiceQuizSetId: str(j['practiceQuizSetId']),
      );
}

class SyllabusPaper {
  SyllabusPaper({
    required this.name,
    this.nameNp,
    this.number,
    this.type,
    this.fullMarks,
    this.passMarks,
    this.minutes,
    this.pattern,
    this.chapters = const [],
  });
  final String? pattern;
  final String name;
  final String? nameNp;
  final int? number;
  final String? type;
  final int? fullMarks;
  final int? passMarks;
  final int? minutes;
  final List<SyllabusChapter> chapters;

  String get typeLabel => switch (type) {
        'objective_mcq' => 'Objective (MCQ)',
        'subjective' || 'subjective_written' => 'Subjective (written)',
        'practical' => 'Practical',
        'interview' => 'Interview',
        _ => type == null ? '' : type!.replaceAll('_', ' '),
      };

  factory SyllabusPaper.fromJson(Json j) => SyllabusPaper(
        name: str(j['name']) ?? 'Paper',
        nameNp: str(j['nameNp']),
        number: intOf(j['paperNumber']),
        type: str(j['paperType']),
        fullMarks: intOf(j['fullMarks']),
        passMarks: intOf(j['passMarks']),
        minutes: intOf(j['timeDurationMinutes']),
        pattern: str(j['questionPattern']),
        chapters: mapList(j['chapters']).map(SyllabusChapter.fromJson).toList(),
      );
}

class SyllabusPost {
  SyllabusPost({
    required this.id,
    required this.name,
    this.nameNp,
    this.slug = '',
    this.shortName,
    this.shortNameNp,
    this.code,
    this.level,
    this.service,
    this.organization,
    this.description,
    this.papers = const [],
    this.stages = const [],
    this.sourceName,
    this.sourceUrl,
    this.verifiedAt,
  });
  final List<SyllabusStage> stages;
  final String? sourceName;
  final String? sourceUrl;
  final String? verifiedAt;
  final String id;
  final String name;
  final String? nameNp;

  /// URL-safe key, also used for the character art at `assets/exams/<slug>.png`.
  final String slug;
  final String? shortName;
  final String? shortNameNp;
  final String? code;
  final String? level;
  final String? service;
  final String? organization;
  final String? description;
  final List<SyllabusPaper> papers;

  int get totalMarks => papers.fold(0, (s, p) => s + (p.fullMarks ?? 0));

  int get topicCount => papers.fold(0, (s, p) => s + p.chapters.fold(0, (c, ch) => c + ch.topics.length));

  String get title => shortName ?? name;
  String? get titleNp => shortNameNp ?? nameNp;
  String get imageAsset => 'assets/exams/$slug.png';

  /// Short label for the organisation, e.g. "PSC", "TSC", "Nepal Police", "NRB".
  String? get orgShort {
    final o = organization;
    if (o == null) return null;
    if (o.contains('Police')) return 'Nepal Police';
    final abbr = RegExp(r'\(([A-Z]{2,6})\)').firstMatch(o)?.group(1);
    return abbr ?? o;
  }

  /// Older API builds have no `slug`; derive it from the id (syl_psc_nayab_subba → nayab-subba).
  static const _slugById = {
    'syl_tsc_licence_basic': 'teaching-licence',
  };
  static String _slugFrom(String id) {
    final known = _slugById[id];
    if (known != null) return known;
    return id.replaceFirst(RegExp(r'^syl_(psc_|tsc_)?'), '').replaceAll('_', '-');
  }

  factory SyllabusPost.fromJson(Json j) {
    final papers = mapList(j['papers']).map(SyllabusPaper.fromJson).toList()
      ..sort((a, b) => (a.number ?? 0).compareTo(b.number ?? 0));
    final id = str(j['id']) ?? '';
    return SyllabusPost(
      id: id,
      name: str(j['name']) ?? 'Post',
      nameNp: str(j['nameNp']),
      slug: str(j['slug']) ?? _slugFrom(id),
      shortName: str(j['shortName']),
      shortNameNp: str(j['shortNameNp']),
      code: str(j['code']),
      level: str(j['level']),
      service: str(j['service']),
      organization: str(j['organization']),
      description: firstStr([j['description'], j['descriptionNp']]),
      papers: papers,
      stages: mapList(j['examStages']).map(SyllabusStage.fromJson).toList(),
      sourceName: str(j['officialSourceName']),
      sourceUrl: str(j['officialSourceUrl']),
      verifiedAt: str(j['verifiedAt']),
    );
  }
}

class SyllabusStage {
  SyllabusStage({required this.name, this.fullMarks});
  final String name;
  final int? fullMarks;

  factory SyllabusStage.fromJson(Json j) => SyllabusStage(name: str(j['name']) ?? 'Stage', fullMarks: intOf(j['fullMarks']));
}
