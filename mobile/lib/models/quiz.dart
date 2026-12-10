import 'json.dart';

class QuizCategory {
  QuizCategory({required this.id, required this.name, this.nameNp, this.questionCount = 0});
  final String id;
  final String name;
  final String? nameNp;
  final int questionCount;

  factory QuizCategory.fromJson(Json j) => QuizCategory(
        id: str(j['id']) ?? '',
        name: str(j['name']) ?? 'Category',
        nameNp: str(j['nameNp']),
        questionCount: intOf(j['questionCount']) ?? 0,
      );
}

class QuizSet {
  QuizSet({
    required this.id,
    required this.title,
    this.titleNp,
    this.category,
    this.level,
    this.description,
    this.totalQuestions = 0,
    this.timeLimitMinutes,
    this.negativeMarkRate = 0,
    this.passThreshold,
    this.isDaily = false,
    this.examProfile,
    this.categoryNp,
    this.examRank,
    this.examName,
    this.examNameNp,
    this.examOrg,
    this.examLevel,
    this.paperId,
    this.paperName,
    this.paperNameNp,
    this.paperType,
    this.paperOrder,
    this.kind,
    this.order,
    this.group,
    this.paperLabel,
    this.subjectName,
    this.subjectNameNp,
    this.topic,
    this.topicNp,
    this.topics = const [],
    this.topicsNp = const [],
    this.part = 0,
    this.yearFrom,
    this.yearTo,
  });
  final String id;
  final String title;
  final String? titleNp;
  final String? category;
  final String? level;
  final String? description;
  final int totalQuestions;
  final int? timeLimitMinutes;
  final double negativeMarkRate;

  /// Pass mark as a fraction (0–1) when the set defines one.
  final double? passThreshold;
  final bool isDaily;

  // Question-bank fields (sets whose id starts with `qb-`).
  final String? examProfile;
  final String? categoryNp;
  final int? examRank;
  final String? examName;
  final String? examNameNp;
  final String? examOrg;
  final String? examLevel;
  final String? paperId;
  final String? paperName;
  final String? paperNameNp;

  /// 'objective_mcq' | 'subjective_written' | 'practical'
  final String? paperType;
  final int? paperOrder;

  /// 'mock' | 'subject' | 'topic' | 'pyq'
  final String? kind;
  final int? order;

  /// For PYQ sets: 'paper' (one real past exam sitting) or 'subject'.
  final String? group;

  /// The past exam a 'paper' set comes from, e.g. "PSC Computer Operator 2072-03-05".
  final String? paperLabel;

  /// Subject (syllabus unit) of a subject / topic set, e.g. "Banking".
  final String? subjectName;
  final String? subjectNameNp;

  /// Topic of a topic set.
  final String? topic;
  final String? topicNp;

  /// Topics covered by a subject set.
  final List<String> topics;
  final List<String> topicsNp;

  /// Part number when a subject is split into several sets (0 = single set).
  final int part;

  /// BS year range of the real past-paper questions in a PYQ set.
  final String? yearFrom;
  final String? yearTo;

  bool get isPastPaper => kind == 'pyq' && group == 'paper';

  /// A set from the bundled question bank, grouped by exam on the Quiz tab.
  bool get isBank => id.startsWith('qb-') && examProfile != null;

  factory QuizSet.fromJson(Json j) {
    var pass = doubleOf(j['passThreshold'] ?? j['passingPercentage']);
    if (pass != null && pass > 1) pass = pass / 100;
    return QuizSet(
      id: str(j['id']) ?? '',
      title: str(j['title']) ?? 'Practice set',
      titleNp: str(j['titleNp']),
      category: str(j['category']),
      level: str(j['level']),
      description: str(j['description']),
      totalQuestions: intOf(j['totalQuestions']) ?? 0,
      timeLimitMinutes: intOf(j['timeLimitMinutes']),
      negativeMarkRate: doubleOf(j['negativeMarkRate']) ?? 0,
      passThreshold: pass,
      isDaily: j['isDailyQuiz'] == true,
      examProfile: str(j['examProfile']),
      categoryNp: str(j['categoryNp']),
      examRank: intOf(j['examRank']),
      examName: str(j['examName']),
      examNameNp: str(j['examNameNp']),
      examOrg: str(j['examOrg']),
      examLevel: str(j['examLevel']),
      paperId: str(j['paperId']),
      paperName: str(j['paperName']),
      paperNameNp: str(j['paperNameNp']),
      paperType: str(j['paperType']),
      paperOrder: intOf(j['paperOrder']),
      kind: str(j['kind']),
      order: intOf(j['order']),
      group: str(j['group']),
      paperLabel: str(j['paperLabel']),
      subjectName: str(j['subjectName']),
      subjectNameNp: str(j['subjectNameNp']),
      topic: str(j['topic']),
      topicNp: str(j['topicNp']),
      topics: strList(j['topics']),
      topicsNp: strList(j['topicsNp']),
      part: intOf(j['part']) ?? 0,
      yearFrom: str(j['yearFrom']),
      yearTo: str(j['yearTo']),
    );
  }
}

class QuizQuestion {
  QuizQuestion({
    required this.id,
    required this.text,
    this.textNp,
    required this.options,
    this.optionsNp = const [],
    this.correctIndex,
    this.explanation,
    this.explanationNp,
    this.topic,
    this.type = 'multiple_choice',
    this.origin,
    this.source,
    this.asOf,
    this.pyq = false,
    this.year,
    this.sourceUrl,
  });
  final String id;
  final String text;
  final String? textNp;
  final List<String> options;
  final List<String> optionsNp;
  final int? correctIndex;
  final String? explanation;
  final String? explanationNp;
  final String? topic;
  final String type;

  /// 'past_paper' | 'model'
  final String? origin;

  /// Where a past-paper question was asked, e.g. "PSC Kharidar 2079 (1st phase)".
  final String? source;
  final String? asOf;

  /// A previous-year question (from a PYQ set).
  final bool pyq;
  final String? year;
  final String? sourceUrl;

  /// True when the question was asked in a real exam.
  bool get isPastPaper => pyq || (origin == 'past_paper' && source != null);

  /// "PSC Kharidar 2079 (1st phase)", or the year alone when that is all we know.
  String? get askedIn => source ?? year;

  bool get hasOrigin => pyq || origin != null || source != null;

  factory QuizQuestion.fromJson(Json j) {
    final type = str(j['questionType']) ?? 'multiple_choice';
    var options = strList(j['options']);
    if (options.isEmpty && type == 'true_false') options = const ['True', 'False'];
    int? correct = intOf(j['correctOption']) ?? intOf(j['correct_answer']);
    if (correct == null && j['isTrue'] is bool) correct = j['isTrue'] == true ? 0 : 1;
    if (correct == null && j['correctAnswers'] is List && (j['correctAnswers'] as List).isNotEmpty) {
      correct = intOf((j['correctAnswers'] as List).first);
    }
    return QuizQuestion(
      id: str(j['id']) ?? '',
      text: firstStr([j['questionText'], j['question'], j['questionTextNp']]) ?? '',
      textNp: str(j['questionTextNp']),
      options: options,
      optionsNp: strList(j['optionsNp']),
      correctIndex: correct,
      explanation: str(j['explanation']),
      explanationNp: str(j['explanationNp']),
      topic: firstStr([j['topic'], j['subject'], j['category']]),
      type: type,
      origin: str(j['origin']),
      source: str(j['source']),
      asOf: str(j['asOf']),
      pyq: j['pyq'] == true,
      year: str(j['year']),
      sourceUrl: str(j['sourceUrl']),
    );
  }

  /// The same question with its options in [order] (new index → original index).
  QuizQuestion reordered(List<int> order) => QuizQuestion(
        id: id,
        text: text,
        textNp: textNp,
        options: [for (final i in order) options[i]],
        optionsNp: optionsNp.length == options.length ? [for (final i in order) optionsNp[i]] : optionsNp,
        correctIndex: correctIndex == null ? null : order.indexOf(correctIndex!),
        explanation: explanation,
        explanationNp: explanationNp,
        topic: topic,
        type: type,
        origin: origin,
        source: source,
        asOf: asOf,
        pyq: pyq,
        year: year,
        sourceUrl: sourceUrl,
      );
}

/// A set plus its questions, as returned by `/quizzes/:id` and `/quizzes/daily`.
class QuizBundle {
  QuizBundle({required this.set, required this.questions});
  final QuizSet set;
  final List<QuizQuestion> questions;

  factory QuizBundle.fromJson(Json j) => QuizBundle(
        set: QuizSet.fromJson(mapOf(j['quizSet']) ?? const {}),
        questions: mapList(j['questions'])
            .map(QuizQuestion.fromJson)
            .where((q) => q.text.isNotEmpty && q.options.length >= 2)
            .toList(),
      );
}

/// Local scoring, matching the server for single-answer questions.
class QuizScore {
  QuizScore({required this.correct, required this.incorrect, required this.skipped, required this.negativeRate});
  final int correct;
  final int incorrect;
  final int skipped;
  final double negativeRate;

  int get total => correct + incorrect + skipped;
  double get deducted => double.parse((incorrect * negativeRate).toStringAsFixed(2));
  double get score {
    final s = correct - deducted;
    return s < 0 ? 0 : double.parse(s.toStringAsFixed(2));
  }

  int get percentage => total == 0 ? 0 : (score / total * 100).round();
  int get accuracy => (correct + incorrect) == 0 ? 0 : (correct / (correct + incorrect) * 100).round();

  static QuizScore compute(List<QuizQuestion> questions, Map<String, int> answers, double negativeRate) {
    var c = 0, w = 0, s = 0;
    for (final q in questions) {
      final a = answers[q.id];
      if (a == null || a < 0) {
        s++;
      } else if (a == q.correctIndex) {
        c++;
      } else {
        w++;
      }
    }
    return QuizScore(correct: c, incorrect: w, skipped: s, negativeRate: negativeRate);
  }
}

/// One saved attempt of the signed-in user (from GET /user/quiz-attempts).
class QuizAttemptSummary {
  QuizAttemptSummary({
    required this.id,
    required this.quizSetId,
    required this.title,
    this.titleNp,
    this.examProfile,
    this.examName,
    this.kind,
    this.subjectName,
    required this.score,
    required this.totalQuestions,
    required this.percentage,
    required this.correct,
    required this.wrong,
    required this.skipped,
    required this.negativeMarks,
    required this.timeTakenSeconds,
    required this.passed,
    this.attemptedAt,
  });
  final String id;
  final String quizSetId;
  final String title;
  final String? titleNp;
  final String? examProfile;
  final String? examName;
  final String? kind;
  final String? subjectName;
  final double score;
  final int totalQuestions;
  final int percentage;
  final int correct;
  final int wrong;
  final int skipped;
  final double negativeMarks;
  final int timeTakenSeconds;
  final bool passed;
  final DateTime? attemptedAt;

  /// Correct out of answered.
  int get accuracy => correct + wrong == 0 ? 0 : (correct * 100 / (correct + wrong)).round();

  String get kindLabel => switch (kind) {
        'mock' => 'Mock test',
        'pyq' => 'Past paper',
        'subject' => 'Subject practice',
        'topic' => 'Topic practice',
        _ => 'Practice set',
      };

  factory QuizAttemptSummary.fromJson(Json j) {
    final correct = intOf(j['correctCount']) ?? 0;
    final wrong = intOf(j['incorrectCount']) ?? 0;
    final total = intOf(j['totalQuestions']) ?? 0;
    return QuizAttemptSummary(
      id: str(j['id']) ?? '',
      quizSetId: str(j['quizSetId']) ?? '',
      title: str(j['quizTitle']) ?? 'Practice set',
      titleNp: str(j['quizTitleNp']),
      examProfile: str(j['examProfile']),
      examName: firstStr([j['category'], j['examName']]),
      kind: str(j['kind']),
      subjectName: str(j['subjectName']),
      score: doubleOf(j['score']) ?? 0,
      totalQuestions: total,
      percentage: intOf(j['percentage']) ?? 0,
      correct: correct,
      wrong: wrong,
      skipped: intOf(j['unattemptedCount'] ?? j['skippedCount']) ?? (total - correct - wrong).clamp(0, total),
      negativeMarks: doubleOf(j['negativeMarksDeducted']) ?? 0,
      timeTakenSeconds: intOf(j['timeTakenSeconds']) ?? 0,
      passed: j['passed'] == true,
      attemptedAt: DateTime.tryParse(str(j['attemptedAt']) ?? '')?.toLocal(),
    );
  }
}

/// What the user has done on one quiz set.
class SetProgress {
  SetProgress(this.count, this.best, this.last);
  final int count;
  final int best;
  final QuizAttemptSummary last;
}
