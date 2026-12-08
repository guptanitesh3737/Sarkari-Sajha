import 'package:flutter_test/flutter_test.dart';
import 'package:sarkari_sajha/models/quiz.dart';
import 'package:sarkari_sajha/models/syllabus.dart';
import 'package:sarkari_sajha/models/vacancy.dart';
import 'package:sarkari_sajha/utils/dates.dart';

void main() {
  group('deadlineStatus', () {
    final today = DateTime(2026, 12, 8);

    test('null deadline is unknown', () {
      expect(deadlineStatus(null, today: today), DeadlineStatus.unknown);
    });
    test('past deadline is closed', () {
      expect(deadlineStatus(DateTime(2026, 12, 7), today: today), DeadlineStatus.closed);
    });
    test('deadline today and within 7 days is closing soon', () {
      expect(deadlineStatus(DateTime(2026, 12, 8), today: today), DeadlineStatus.closingSoon);
      expect(deadlineStatus(DateTime(2026, 12, 15), today: today), DeadlineStatus.closingSoon);
    });
    test('deadline further out is open', () {
      expect(deadlineStatus(DateTime(2026, 12, 16), today: today), DeadlineStatus.open);
    });
    test('hint text', () {
      expect(deadlineHint(DateTime(2026, 12, 8), today: today), 'Closes today');
      expect(deadlineHint(DateTime(2026, 12, 9), today: today), '1 day left');
      expect(deadlineHint(DateTime(2026, 12, 13), today: today), '5 days left');
      expect(deadlineHint(DateTime(2026, 12, 1), today: today), 'Closed 1 Dec');
      expect(deadlineHint(null, today: today), 'Deadline not announced');
    });
  });

  group('parseDay', () {
    test('parses dates and ISO timestamps', () {
      expect(parseDay('2026-09-08'), DateTime(2026, 9, 8));
      expect(parseDay('2026-09-08T10:00:00.000Z'), DateTime(2026, 9, 8));
    });
    test('rejects junk', () {
      expect(parseDay(''), isNull);
      expect(parseDay('Not specified'), isNull);
      expect(parseDay(null), isNull);
    });
  });

  group('Vacancy.fromJson', () {
    final json = {
      'id': 'vac_1',
      'slug': 'statistical-assistant-2026',
      'title': 'Statistical Assistant',
      'organization': 'National Statistics Office',
      'shortOrg': 'NSO',
      'number_of_posts': 34,
      'job_level': 'Non-Gazetted First Class (Level 5)',
      'application_deadline': '2099-09-08',
      'application_fee': '700',
      'age_requirement': {'min': 18, 'maxMale': 35, 'maxFemale': 40},
      'quotaBreakdown': {'open': 19, 'female': 5, 'dalit': 0},
      'experience': 'Not specified in the available official notice.',
      'eligibleFields': ['Statistics', 'Mathematics'],
      'status': 'published',
    };

    test('reads core fields with fallbacks', () {
      final v = Vacancy.fromJson(json);
      expect(v.id, 'vac_1');
      expect(v.posts, 34);
      expect(v.fee, 700);
      expect(v.displayOrg, 'NSO');
      expect(v.deadline, DateTime(2099, 9, 8));
      expect(v.ageText, '18–35 years (female: up to 40)');
      expect(v.quota, {'open': 19, 'female': 5});
      expect(v.eligibleFields, ['Statistics', 'Mathematics']);
    });

    test('expired server status forces closed', () {
      final v = Vacancy.fromJson({...json, 'status': 'expired'});
      expect(v.statusOn(DateTime(2026, 1, 1)), DeadlineStatus.closed);
      expect(Vacancy.fromJson(json).statusOn(DateTime(2026, 1, 1)), DeadlineStatus.open);
    });

    test('tolerates a nearly empty document', () {
      final v = Vacancy.fromJson({'id': 'x'});
      expect(v.title, 'Untitled vacancy');
      expect(v.slug, 'x');
      expect(v.statusOn(), DeadlineStatus.unknown);
    });

    test('VacancyPage paging', () {
      final p = VacancyPage.fromJson({
        'data': [json],
        'total': 10,
        'page': 1,
        'limit': 1,
        'totalPages': 10,
      });
      expect(p.items.length, 1);
      expect(p.hasMore, isTrue);
    });
  });

  group('Quiz', () {
    final bundle = QuizBundle.fromJson({
      'quizSet': {'id': 's1', 'title': 'Mock', 'negativeMarkRate': 0.2, 'passThreshold': 0.4, 'timeLimitMinutes': 20},
      'questions': [
        {'id': 'q1', 'questionText': 'A?', 'options': ['a', 'b', 'c', 'd'], 'correctOption': 1},
        {'id': 'q2', 'question': 'B?', 'options': ['a', 'b'], 'correct_answer': 0},
        {'id': 'q3', 'questionText': 'C?', 'questionType': 'true_false', 'isTrue': false},
        {'id': 'q4', 'questionText': 'No options'},
      ],
    });

    test('parses questions and drops broken ones', () {
      expect(bundle.set.passThreshold, 0.4);
      expect(bundle.questions.map((q) => q.id), ['q1', 'q2', 'q3']);
      expect(bundle.questions[2].options, ['True', 'False']);
      expect(bundle.questions[2].correctIndex, 1);
    });

    test('scores with negative marking', () {
      final s = QuizScore.compute(bundle.questions, {'q1': 1, 'q2': 1}, 0.2);
      expect(s.correct, 1);
      expect(s.incorrect, 1);
      expect(s.skipped, 1);
      expect(s.score, 0.8);
      expect(s.percentage, 27);
      expect(s.accuracy, 50);
    });

    test('score never goes negative', () {
      final s = QuizScore.compute(bundle.questions, {'q1': 0, 'q2': 1, 'q3': 0}, 0.5);
      expect(s.score, 0);
    });
  });

  test('SyllabusPost sorts papers and totals marks', () {
    final p = SyllabusPost.fromJson({
      'id': 'post',
      'name': 'Kharidar',
      'papers': [
        {'name': 'Second', 'paperNumber': 2, 'fullMarks': 100},
        {'name': 'First', 'paperNumber': 1, 'fullMarks': 100, 'paperType': 'objective_mcq'},
      ],
    });
    expect(p.papers.first.name, 'First');
    expect(p.papers.first.typeLabel, 'Objective (MCQ)');
    expect(p.totalMarks, 200);
  });
}
