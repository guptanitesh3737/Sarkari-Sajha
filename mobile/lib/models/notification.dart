import 'json.dart';

/// One row of `GET /notifications/in-app`.
class InAppNotification {
  InAppNotification({
    required this.id,
    required this.title,
    this.titleNp,
    required this.message,
    this.messageNp,
    required this.type,
    this.priority,
    this.vacancyId,
    this.quizSetId,
    required this.isRead,
    this.createdAt,
  });
  final String id;
  final String title;
  final String? titleNp;
  final String message;
  final String? messageNp;
  final String type;
  final String? priority;
  final String? vacancyId;
  final String? quizSetId;
  bool isRead;
  final DateTime? createdAt;

  bool get isJob => type == 'job_match' || type == 'vacancy_alert';
  bool get isDeadline => type == 'deadline_reminder';
  bool get isQuiz => type == 'quiz_announcement';
  bool get isAnnouncement => type == 'platform_announcement' || type == 'system_alert';

  factory InAppNotification.fromJson(Json j) => InAppNotification(
        id: str(j['id']) ?? '',
        title: str(j['title']) ?? '',
        titleNp: str(j['titleNp']),
        message: str(j['message']) ?? '',
        messageNp: str(j['messageNp']),
        type: str(j['type']) ?? 'system_alert',
        priority: str(j['priority']),
        vacancyId: str(j['vacancyId']),
        quizSetId: str(j['quizSetId']),
        isRead: j['isRead'] == true,
        createdAt: DateTime.tryParse(str(j['createdAt']) ?? ''),
      );
}
