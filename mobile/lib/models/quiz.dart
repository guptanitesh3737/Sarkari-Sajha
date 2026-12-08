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
    );
  }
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
