import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../config.dart';
import '../models/json.dart';
import '../models/announcement.dart';
import '../models/notification.dart';
import '../models/quiz.dart';
import '../models/syllabus.dart';
import '../models/user.dart';
import '../models/vacancy.dart';
import 'auth.dart';

class ApiException implements Exception {
  ApiException(this.message, {this.status});
  final String message;
  final int? status;
  bool get isAuth => status == 401;
  @override
  String toString() => message;
}

/// Vacancy list filter, mapped onto the Worker's `deadline` query param.
/// Open is the default list; past-deadline notices only show under [closed].
enum VacancyFilter { open, closingSoon, closed }

/// Extra list filters from the website's Filters panel (VacancyList.tsx).
class VacancyQuery {
  const VacancyQuery({
    this.category,
    this.province,
    this.district,
    this.organization,
    this.qualification,
    this.subject,
    this.jobLevel,
    this.within,
    this.sortBy,
  });
  final String? category;
  final String? province;
  final String? district;
  final String? organization;
  final String? qualification;
  final String? subject;
  final String? jobLevel;

  /// 'week' or 'month' (open notices closing within 7 / 30 days).
  final String? within;

  /// newest | deadline_soonest | most_viewed | most_saved
  final String? sortBy;

  static const none = VacancyQuery();

  /// How many filters are set (sort and type chip not counted).
  int get count => [province, district, organization, qualification, subject, jobLevel, within].where((v) => v != null).length;

  VacancyQuery copyWith({
    Object? category = _keep,
    Object? province = _keep,
    Object? district = _keep,
    Object? organization = _keep,
    Object? qualification = _keep,
    Object? subject = _keep,
    Object? jobLevel = _keep,
    Object? within = _keep,
    Object? sortBy = _keep,
  }) =>
      VacancyQuery(
        category: category == _keep ? this.category : category as String?,
        province: province == _keep ? this.province : province as String?,
        district: district == _keep ? this.district : district as String?,
        organization: organization == _keep ? this.organization : organization as String?,
        qualification: qualification == _keep ? this.qualification : qualification as String?,
        subject: subject == _keep ? this.subject : subject as String?,
        jobLevel: jobLevel == _keep ? this.jobLevel : jobLevel as String?,
        within: within == _keep ? this.within : within as String?,
        sortBy: sortBy == _keep ? this.sortBy : sortBy as String?,
      );

  Map<String, String> toQuery() => {
        'category': ?category,
        'province': ?province,
        'district': ?district,
        'organization': ?organization,
        'qualification': ?qualification,
        'subject': ?subject,
        'job_level': ?jobLevel,
      };
}

const _keep = Object();

/// Thin client for the Cloudflare Worker API.
class Api {
  Api._({http.Client? client, AuthService? auth})
      : _http = client ?? http.Client(),
        _auth = auth ?? AuthService.instance;
  static final Api instance = Api._();

  final http.Client _http;
  final AuthService _auth;

  // ---------------------------------------------------------------- vacancies
  Future<VacancyPage> vacancies({
    int page = 1,
    int limit = 12,
    String search = '',
    VacancyFilter filter = VacancyFilter.open,
    VacancyQuery query = VacancyQuery.none,
  }) async {
    final q = <String, String>{
      'page': '$page',
      'limit': '$limit',
      if (search.trim().isNotEmpty) 'search': search.trim(),
      ...query.toQuery(),
      'deadline': switch (filter) {
        VacancyFilter.open => query.within ?? 'active',
        VacancyFilter.closingSoon => 'week',
        VacancyFilter.closed => 'expired',
      },
      // For closed notices the API returns the most recently closed first.
      'sortBy': query.sortBy ?? 'deadline_soonest',
    };
    return VacancyPage.fromJson(await _getMap('/vacancies', query: q));
  }

  /// Every public vacancy (used to resolve tracked items on the dashboard).
  Future<List<Vacancy>> allVacancies() async {
    final list = await _get('/vacancies', query: {'flat': 'true'});
    return mapList(list).map(Vacancy.fromJson).toList();
  }

  /// Reports a mistake on a notice (website: VacancyReportModal).
  Future<void> reportVacancy(String vacancyId, {required String reportType, required String description}) async {
    final u = _auth.user;
    await _send('POST', '/vacancies/${Uri.encodeComponent(vacancyId)}/report', body: {
      'reportType': reportType,
      'description': description,
      if (u != null) 'userEmail': u.email,
      if (u != null) 'userId': u.uid,
    });
  }

  Future<Vacancy> vacancy(String idOrSlug) async =>
      Vacancy.fromJson(await _getMap('/vacancies/${Uri.encodeComponent(idOrSlug)}'));

  Future<void> trackApplyClick(String vacancyId) =>
      _send('POST', '/analytics/track-apply-click', body: {'vacancyId': vacancyId}).then((_) {}, onError: (_) {});

  Future<void> trackSave(String vacancyId, {required bool saved}) => _send(
        'POST',
        '/analytics/track-save',
        body: {'vacancyId': vacancyId, if (!saved) 'action': 'unsave'},
      ).then((_) {}, onError: (_) {});

  // ---------------------------------------------------------------- syllabus
  Future<List<SyllabusPost>> syllabus() async =>
      mapList(await _get('/syllabus')).map(SyllabusPost.fromJson).toList();

  Future<SyllabusPost> syllabusPost(String id) async =>
      SyllabusPost.fromJson(await _getMap('/syllabus/${Uri.encodeComponent(id)}'));

  // ---------------------------------------------------------------- quizzes
  Future<List<QuizCategory>> quizCategories() async =>
      mapList(await _get('/quiz-categories')).map(QuizCategory.fromJson).toList();

  Future<List<QuizSet>> quizSets() async => mapList(await _get('/quizzes')).map(QuizSet.fromJson).toList();

  Future<QuizBundle> dailyQuiz() async => QuizBundle.fromJson(await _getMap('/quizzes/daily'));

  Future<QuizBundle> quiz(String id) async =>
      QuizBundle.fromJson(await _getMap('/quizzes/${Uri.encodeComponent(id)}'));

  /// Records an attempt on the server (signed-in only). Returns the server's response.
  Future<Json> submitQuiz({
    required String quizSetId,
    required Map<String, int> answers,
    required int timeTakenSeconds,
  }) async {
    final r = await _send('POST', '/quizzes/submit', auth: true, body: {
      'quizSetId': quizSetId,
      'answers': answers,
      'timeTakenSeconds': timeTakenSeconds,
      'client': 'app',
    });
    return mapOf(r) ?? const {};
  }

  /// The signed-in user's saved attempts, newest first.
  Future<List<QuizAttemptSummary>> quizAttempts() async =>
      mapList(await _get('/user/quiz-attempts', auth: true)).map(QuizAttemptSummary.fromJson).toList();

  // ---------------------------------------------------------------- user
  Future<List<TrackedApplication>> applications() async =>
      mapList(await _get('/applications', auth: true)).map(TrackedApplication.fromJson).toList();

  Future<TrackedApplication> saveApplication(String vacancyId, {String status = 'Bookmarked'}) async {
    final r = await _send('POST', '/applications', auth: true, body: {'vacancyId': vacancyId, 'status': status});
    return TrackedApplication.fromJson(mapOf(r) ?? const {});
  }

  Future<void> deleteApplication(String id) async {
    await _send('DELETE', '/applications/${Uri.encodeComponent(id)}', auth: true);
  }

  Future<UserProfile> profile() async => UserProfile.fromJson(await _getMap('/profile', auth: true));

  Future<UserProfile> updateProfile(Map<String, dynamic> patch) async {
    final r = await _send('PUT', '/profile', auth: true, body: patch);
    return UserProfile.fromJson(mapOf(r) ?? const {});
  }

  /// Updates a saved vacancy's tracking status (Applied, Interview…).
  Future<void> updateApplication(String id, Map<String, dynamic> patch) async {
    await _send('PUT', '/applications/${Uri.encodeComponent(id)}', auth: true, body: patch);
  }

  /// Uploads a WebP profile photo; returns the new `photoUrl`.
  Future<String> uploadPhoto(Uint8List webp) async {
    final r = mapOf(await _send('POST', '/profile/photo', auth: true, raw: webp, contentType: 'image/webp'));
    final url = str(r?['photoUrl']);
    if (url == null) throw ApiException('Could not upload the photo. Please try again.');
    return url;
  }

  Future<void> removePhoto() async {
    await _send('DELETE', '/profile/photo', auth: true);
  }

  // ---------------------------------------------------------------- notifications
  Future<List<InAppNotification>> notifications() async {
    final j = await _getMap('/notifications/in-app', auth: true);
    return mapList(j['notifications']).map(InAppNotification.fromJson).toList();
  }

  Future<void> markNotificationRead(String id) async {
    await _send('POST', '/notifications/mark-read', auth: true, body: {'notificationId': id});
  }

  Future<void> markAllNotificationsRead() async {
    await _send('POST', '/notifications/mark-all-read', auth: true);
  }

  Future<void> deleteNotification(String id) async {
    await _send('DELETE', '/notifications/${Uri.encodeComponent(id)}', auth: true);
  }

  // ---------------------------------------------------------------- push + announcements
  /// Registers this device's FCM token for the signed-in user (deadline reminders).
  Future<void> registerDevice(Map<String, dynamic> body) async {
    await _send('POST', '/devices', auth: true, body: body);
  }

  /// Forgets this device's token (sign-out). Needs no session.
  Future<void> unregisterDevice(String token) async {
    await _send('DELETE', '/devices/${Uri.encodeComponent(token)}');
  }

  /// Live (published, in-date) announcements, most important first.
  Future<List<Announcement>> announcements() async =>
      mapList(await _get('/announcements')).map(Announcement.fromJson).toList();

  // ---------------------------------------------------------------- feedback
  Future<void> sendFeedback({required String type, required String title, required String description, required int rating}) async {
    final u = _auth.user;
    await _send('POST', '/beta/feedback', body: {
      'type': type,
      'title': title,
      'description': description,
      'rating': rating,
      'contextUrl': 'app',
      if (u != null) 'userEmail': u.email,
      if (u?.displayName != null) 'userName': u!.displayName,
    });
  }

  Future<void> sendSurvey(Map<String, String> answers) async {
    await _send('POST', '/beta/survey', body: {'answers': answers});
  }

  /// AI explanation of a missed question: `explanationEn`, `explanationNp`, `mnemonicTip`.
  Future<Json> aiExplain({required String questionText, required String selected, required String correct, String? topic}) async {
    final r = await _send('POST', '/quizzes/ai-explain', auth: true, body: {
      'questionText': questionText,
      'selectedOption': selected,
      'correctOptionText': correct,
      'topic': ?topic,
    });
    final m = mapOf(r);
    if (m == null || (str(m['explanationEn']) == null && str(m['explanationNp']) == null)) {
      throw ApiException('The AI could not explain this one right now.');
    }
    return m;
  }

  /// Unread in-app notification count (0 when unavailable).
  Future<int> unreadNotifications() async {
    final j = await _getMap('/notifications/in-app', auth: true);
    return intOf(j['unreadCount']) ?? 0;
  }

  // ---------------------------------------------------------------- AI assistant
  /// Asks the AI assistant (signed-in only). Returns the structured reply.
  /// Rates an assistant reply (best effort).
  Future<void> aiFeedback(String reply, String rating) => _send('POST', '/ai-assistant/feedback', body: {
        'messageId': 'app_${DateTime.now().millisecondsSinceEpoch}',
        'userQuery': 'Query',
        'aiResponseSnippet': reply.length > 150 ? reply.substring(0, 150) : reply,
        'rating': rating,
      }).then((_) {});

  // ---------------------------------------------------------------- plumbing
  Future<Json> _getMap(String path, {Map<String, String>? query, bool auth = false}) async {
    final r = await _get(path, query: query, auth: auth);
    final m = mapOf(r);
    if (m == null) throw ApiException('Unexpected response from the server.');
    return m;
  }

  Future<dynamic> _get(String path, {Map<String, String>? query, bool auth = false}) =>
      _send('GET', path, query: query, auth: auth);

  Future<dynamic> _send(
    String method,
    String path, {
    Map<String, String>? query,
    Object? body,
    bool auth = false,
    Uint8List? raw,
    String? contentType,
  }) async {
    final uri = Uri.parse('${AppConfig.apiBase}$path').replace(queryParameters: query);

    Future<http.Response> attempt({bool force = false}) async {
      final headers = <String, String>{'Accept': 'application/json'};
      if (body != null) headers['Content-Type'] = 'application/json';
      if (raw != null) headers['Content-Type'] = contentType ?? 'application/octet-stream';
      // Attach a token whenever we have one, so optionalAuth routes know the user.
      String? token;
      if (auth) {
        token = await _auth.idToken(forceRefresh: force);
      } else {
        // Best effort on public routes: never fail a public read over a token hiccup.
        token = await _auth.idToken(forceRefresh: force).catchError((_) => null);
      }
      if (auth && token == null) throw ApiException('Please sign in to continue.', status: 401);
      if (token != null) headers['Authorization'] = 'Bearer $token';
      final req = http.Request(method, uri)..headers.addAll(headers);
      if (body != null) req.body = jsonEncode(body);
      if (raw != null) req.bodyBytes = raw;
      final streamed = await _http.send(req).timeout(const Duration(seconds: 25));
      return http.Response.fromStream(streamed);
    }

    http.Response res;
    try {
      res = await attempt();
      if (res.statusCode == 401 && _auth.isSignedIn) res = await attempt(force: true);
    } on ApiException {
      rethrow;
    } on AuthException catch (e) {
      throw ApiException(e.message);
    } on TimeoutException {
      throw ApiException('The server took too long to respond. Please try again.');
    } on SocketException {
      throw ApiException('No internet connection. Check your network and try again.');
    } on http.ClientException {
      throw ApiException('Could not reach SarkariSajha. Check your connection.');
    }

    dynamic decoded;
    if (res.body.isNotEmpty) {
      try {
        decoded = jsonDecode(utf8.decode(res.bodyBytes));
      } catch (_) {
        decoded = null;
      }
    }
    if (res.statusCode >= 200 && res.statusCode < 300) return decoded;

    final msg = (decoded is Map && decoded['error'] is String) ? decoded['error'] as String : null;
    if (res.statusCode == 401) throw ApiException(msg ?? 'Please sign in to continue.', status: 401);
    if (res.statusCode == 404) throw ApiException(msg ?? 'Not found.', status: 404);
    if (res.statusCode == 429) throw ApiException('Too many requests. Please wait a moment.', status: 429);
    throw ApiException(msg ?? 'Server error (${res.statusCode}). Please try again.', status: res.statusCode);
  }
}
