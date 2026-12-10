import 'dart:async';
import 'dart:convert';
import 'dart:collection';
import 'dart:io';
import 'dart:isolate';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../config.dart';
import '../models/json.dart';
import '../models/announcement.dart';
import '../models/notification.dart';
import '../models/quiz.dart';
import '../models/syllabus.dart';
import '../models/user.dart';
import '../models/vacancy.dart';
import 'api_cache.dart';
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
    bool force = false,
  }) {
    final q = _vacancyQuery(page, limit, search, filter, query);
    return _fetch('/vacancies', VacancyPage.fromJson.json, query: q, persist: _keepVacancies(page, search, query), force: force);
  }

  /// [vacancies], drawing the saved copy first (plain first pages only; searches are not kept).
  Stream<VacancyPage> watchVacancies({
    int page = 1,
    int limit = 12,
    String search = '',
    VacancyFilter filter = VacancyFilter.open,
    VacancyQuery query = VacancyQuery.none,
    bool force = false,
  }) {
    final q = _vacancyQuery(page, limit, search, filter, query);
    return _watch('/vacancies', VacancyPage.fromJson.json, query: q, persist: _keepVacancies(page, search, query), force: force);
  }

  static bool _keepVacancies(int page, String search, VacancyQuery query) =>
      page == 1 && search.trim().isEmpty && query.count == 0;

  static Map<String, String> _vacancyQuery(int page, int limit, String search, VacancyFilter filter, VacancyQuery query) {
    return <String, String>{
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
  }

  /// Every public vacancy (used to resolve tracked items on the dashboard).
  Future<List<Vacancy>> allVacancies({bool force = false}) =>
      _fetch('/vacancies', _vacancyList, query: const {'flat': 'true'}, persist: true, force: force);

  Stream<List<Vacancy>> watchAllVacancies() => _watch('/vacancies', _vacancyList, query: const {'flat': 'true'});

  static List<Vacancy> _vacancyList(dynamic j) => mapList(j).map(Vacancy.fromJson).toList();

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

  Future<Vacancy> vacancy(String idOrSlug, {bool force = false}) =>
      _fetch('/vacancies/${Uri.encodeComponent(idOrSlug)}', Vacancy.fromJson.json, persist: true, force: force);

  Stream<Vacancy> watchVacancy(String idOrSlug, {bool force = false}) =>
      _watch('/vacancies/${Uri.encodeComponent(idOrSlug)}', Vacancy.fromJson.json, force: force);

  Future<void> trackApplyClick(String vacancyId) =>
      _send('POST', '/analytics/track-apply-click', body: {'vacancyId': vacancyId}).then((_) {}, onError: (_) {});

  Future<void> trackSave(String vacancyId, {required bool saved}) => _send(
        'POST',
        '/analytics/track-save',
        body: {'vacancyId': vacancyId, if (!saved) 'action': 'unsave'},
      ).then((_) {}, onError: (_) {});

  // ---------------------------------------------------------------- syllabus
  Future<List<SyllabusPost>> syllabus({bool force = false}) => _fetch('/syllabus', _syllabusList, persist: true, force: force);

  Stream<List<SyllabusPost>> watchSyllabus() => _watch('/syllabus', _syllabusList);

  static List<SyllabusPost> _syllabusList(dynamic j) => mapList(j).map(SyllabusPost.fromJson).toList();

  Future<SyllabusPost> syllabusPost(String id) async =>
      SyllabusPost.fromJson(await _getMap('/syllabus/${Uri.encodeComponent(id)}'));

  // ---------------------------------------------------------------- quizzes
  Future<List<QuizCategory>> quizCategories() async =>
      mapList(await _get('/quiz-categories')).map(QuizCategory.fromJson).toList();

  /// The quiz catalogue (~650 KB raw). Shared by the Quiz tab, syllabus pages, profile
  /// progress and push topics: fetched and parsed once, then served from memory.
  Future<List<QuizSet>> quizSets({bool force = false}) =>
      _fetch('/quizzes', _quizSetList, persist: true, ttl: const Duration(minutes: 10), force: force);

  Stream<List<QuizSet>> watchQuizSets() => _watch('/quizzes', _quizSetList, ttl: const Duration(minutes: 10));

  static List<QuizSet> _quizSetList(dynamic j) => mapList(j).map(QuizSet.fromJson).toList();

  Future<QuizBundle> dailyQuiz({bool force = false}) =>
      _fetch('/quizzes/daily', QuizBundle.fromJson.json, persist: true, force: force);

  Stream<QuizBundle> watchDailyQuiz() => _watch('/quizzes/daily', QuizBundle.fromJson.json);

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

  Future<UserProfile> profile() async {
    final j = await _getMap('/profile', auth: true);
    final uid = _auth.user?.uid;
    if (uid != null) unawaited(ApiCache.instance.write(profileCacheKey(uid), jsonEncode(j)));
    return UserProfile.fromJson(j);
  }

  /// The profile saved on this device by the last [profile] call for [uid], if any.
  Future<UserProfile?> savedProfile(String uid) async {
    final text = await ApiCache.instance.read(profileCacheKey(uid));
    if (text == null) return null;
    try {
      final m = mapOf(jsonDecode(text));
      return m == null ? null : UserProfile.fromJson(m);
    } catch (_) {
      return null;
    }
  }

  static String profileCacheKey(String uid) => '/profile#$uid';

  Future<UserProfile> updateProfile(Map<String, dynamic> patch) async {
    final r = await _send('PUT', '/profile', auth: true, body: patch);
    final m = mapOf(r) ?? const <String, dynamic>{};
    final uid = _auth.user?.uid;
    if (uid != null && m.isNotEmpty) unawaited(ApiCache.instance.write(profileCacheKey(uid), jsonEncode(m)));
    return UserProfile.fromJson(m);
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
  Future<List<Announcement>> announcements() => _fetch('/announcements', _announcementList, persist: true);

  Stream<List<Announcement>> watchAnnouncements() => _watch('/announcements', _announcementList, ttl: const Duration(minutes: 10));

  static List<Announcement> _announcementList(dynamic j) => mapList(j).map(Announcement.fromJson).toList();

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

  // ---------------------------------------------------------------- cache
  /// True after a read failed for lack of network (cleared by the next answer from the
  /// server). Screens keep showing their saved copies meanwhile.
  final ValueNotifier<bool> offline = ValueNotifier(false);

  /// In-memory results by request: in-flight requests are shared, and answers are
  /// reused for [_fetch]'s ttl, so several screens asking at once make one request.
  final Map<String, _Entry> _mem = {};

  static String _key(String path, Map<String, String>? query) =>
      query == null || query.isEmpty ? path : Uri(path: path, queryParameters: SplayTreeMap.of(query)).toString();

  /// A public GET, de-duplicated and kept in memory for [ttl]; the raw body is
  /// also saved on the device when [persist] (for [_watch] next launch / offline).
  Future<T> _fetch<T>(
    String path,
    T Function(dynamic) parse, {
    Map<String, String>? query,
    bool persist = false,
    Duration ttl = const Duration(minutes: 3),
    bool force = false,
  }) {
    final key = _key(path, query);
    final hit = _mem[key];
    if (!force && hit != null && (hit.pending || DateTime.now().difference(hit.at) < ttl)) {
      return hit.future.then((v) => v as T);
    }
    final f = () async {
      final text = await _getText(path, query: query);
      final v = await _parse(text, parse);
      if (persist) unawaited(ApiCache.instance.write(key, text));
      return v;
    }();
    final e = _Entry(f, hit?.last);
    _mem[key] = e;
    f.then((v) {
      e
        ..pending = false
        ..at = DateTime.now()
        ..last = v;
    }, onError: (_) {
      if (_mem[key] == e) {
        // Forget the failure so the next ask retries, but keep the last good value.
        if (e.last == null) {
          _mem.remove(key);
        } else {
          _mem[key] = _Entry(Future.value(e.last), e.last)
            ..pending = false
            ..at = DateTime.fromMillisecondsSinceEpoch(0);
        }
      }
    });
    return f;
  }

  /// Stale-while-revalidate: emits the copy from memory or the device first (if any),
  /// then the server's. Offline with a saved copy, it ends quietly after the copy;
  /// with no copy, it ends with the error. A copy fetched within [ttl] is used as is.
  Stream<T> _watch<T>(
    String path,
    T Function(dynamic) parse, {
    Map<String, String>? query,
    bool persist = true,
    Duration ttl = const Duration(minutes: 3),
    bool force = false,
  }) async* {
    final key = _key(path, query);
    final hit = _mem[key];
    if (!force && hit != null && !hit.pending && hit.last is T && DateTime.now().difference(hit.at) < ttl) {
      yield hit.last as T;
      return;
    }
    var netDone = false;
    final net = _fetch(path, parse, query: query, persist: persist, ttl: ttl, force: force).then<(T?, Object?)>(
      (v) {
        netDone = true;
        return (v, null);
      },
      onError: (Object e) {
        netDone = true;
        return (null, e);
      },
    );
    T? saved;
    var shown = false;
    final last = hit?.last;
    if (last is T) {
      saved = last;
    } else if (persist) {
      // Skipped only if the server already answered; offline errors come back at once,
      // and then this copy is exactly what is needed.
      final text = await ApiCache.instance.read(key);
      if (text != null && !(netDone && _mem[key]?.last is T)) {
        try {
          saved = await _parse(text, parse);
        } catch (_) {}
      }
    }
    if (saved != null && !netDone) {
      shown = true;
      yield saved;
    }
    final (fresh, error) = await net;
    if (error == null) {
      yield fresh as T;
    } else if (saved != null) {
      if (!shown) yield saved;
    } else {
      throw error;
    }
  }

  /// JSON → models. Big bodies (syllabus, quiz catalogue, the flat vacancy list) are
  /// decoded and parsed on a background isolate so scrolling and animations stay smooth.
  static Future<T> _parse<T>(String text, T Function(dynamic) parse) {
    if (text.length < 96 * 1024) return Future.sync(() => parse(jsonDecode(text)));
    return Isolate.run(() => parse(jsonDecode(text)));
  }

  /// A public GET's body text (throws [ApiException] like [_send]).
  Future<String> _getText(String path, {Map<String, String>? query}) async {
    final res = await _request('GET', path, query: query);
    final text = utf8.decode(res.bodyBytes);
    if (res.statusCode >= 200 && res.statusCode < 300) return text;
    _throwFor(res.statusCode, text.isEmpty ? null : _tryDecode(text));
  }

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
    final res = await _request(method, path, query: query, body: body, auth: auth, raw: raw, contentType: contentType);
    final decoded = res.bodyBytes.isEmpty ? null : _tryDecode(utf8.decode(res.bodyBytes, allowMalformed: true));
    if (res.statusCode >= 200 && res.statusCode < 300) return decoded;
    _throwFor(res.statusCode, decoded);
  }

  static dynamic _tryDecode(String text) {
    try {
      return jsonDecode(text);
    } catch (_) {
      return null;
    }
  }

  static Never _throwFor(int status, dynamic decoded) {
    final msg = (decoded is Map && decoded['error'] is String) ? decoded['error'] as String : null;
    if (status == 401) throw ApiException(msg ?? 'Please sign in to continue.', status: 401);
    if (status == 404) throw ApiException(msg ?? 'Not found.', status: 404);
    if (status == 429) throw ApiException('Too many requests. Please wait a moment.', status: 429);
    throw ApiException(msg ?? 'Server error ($status). Please try again.', status: status);
  }

  /// Sends one request (retrying once with a fresh token on 401 when signed in).
  Future<http.Response> _request(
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
      if (auth || force) {
        token = auth
            ? await _auth.idToken(forceRefresh: force)
            : await _auth.idToken(forceRefresh: force).catchError((_) => null);
      } else {
        // Public routes never wait on a token refresh (a round trip to Google at every cold
        // start): attach the token only if one is already valid, and warm one up meanwhile.
        token = _auth.cachedIdToken;
        if (token == null && _auth.isSignedIn) _auth.idToken().then((_) {}, onError: (_) {});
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
      offline.value = true;
      throw ApiException('The server took too long to respond. Please try again.');
    } on SocketException {
      offline.value = true;
      throw ApiException('No internet connection. Check your network and try again.');
    } on http.ClientException {
      offline.value = true;
      throw ApiException('Could not reach SarkariSajha. Check your connection.');
    }
    offline.value = false;
    return res;
  }
}

class _Entry {
  _Entry(this.future, this.last);
  final Future<Object?> future;
  bool pending = true;
  DateTime at = DateTime.now();

  /// The last good value for this request (kept across failed refreshes).
  Object? last;
}

extension<T> on T Function(Json) {
  /// Adapts a `fromJson(Map)` to the raw decoded body (a non-object body is an error).
  T Function(dynamic) get json => (dynamic j) {
        final m = mapOf(j);
        if (m == null) throw ApiException('Unexpected response from the server.');
        return this(m);
      };
}
