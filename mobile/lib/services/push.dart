import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../i18n.dart';
import '../models/quiz_exam.dart';
import 'api.dart';
import 'auth.dart';
import 'profile_store.dart';

/// What a tapped (or foreground) push asks the app to open.
class PushTap {
  PushTap({required this.route, this.title, this.body});
  final String route;
  final String? title;
  final String? body;
}

/// Push notifications over Firebase Cloud Messaging.
///
/// Everyone gets topics (`all`, `vacancies`, `exams`, `exam_<slug>`, `lang_en|lang_np`); signed-in
/// users also register the device token so the daily job can send their deadline reminders.
class PushService extends ChangeNotifier {
  PushService._();
  static final PushService instance = PushService._();

  static const _kJobs = 'push.newJobs';
  static const _kExams = 'push.examUpdates';
  static const _kReminders = 'push.reminders';
  static const _kAsked = 'push.asked';
  static const _kPromptDismissed = 'push.promptDismissed';
  static const _kTopics = 'push.topics';
  static const _kRegistered = 'push.registeredUid';

  bool _available = false;
  bool _started = false;
  bool newJobs = true;
  bool examUpdates = true;
  bool reminders = true;
  bool _asked = false;
  bool _promptDismissed = false;
  bool _allowed = false;
  String? _token;
  String? _registeredUid;
  String? _registeredKey;
  Set<String> _topics = {};
  String? _examSlugFor;
  String? _examSlug;
  Timer? _debounce;

  /// Taps and foreground messages for the UI (see `PushRouter` in main.dart).
  final StreamController<PushTap> _taps = StreamController.broadcast();
  final StreamController<PushTap> _foreground = StreamController.broadcast();
  Stream<PushTap> get taps => _taps.stream;
  Stream<PushTap> get foreground => _foreground.stream;
  PushTap? _initialTap;

  /// Firebase came up and FCM can be used on this device.
  bool get available => _available;

  /// The system lets the app post notifications.
  bool get allowed => _allowed;

  /// Whether to show the friendly "turn on notifications" card.
  bool get shouldPrompt => _available && !_allowed && !_promptDismissed;

  /// Already asked once and still not allowed: Android may not show its dialog again.
  bool get askedBefore => _asked;

  String? get token => _token;

  Future<void>? _firebase;

  /// Call once from main() before runApp. Never throws. Reads the saved settings only;
  /// Firebase starts in the background (it is not needed for the first screen) and
  /// [start] waits for it.
  Future<void> init() async {
    _firebase ??= _initFirebase();
    final p = await SharedPreferences.getInstance();
    newJobs = p.getBool(_kJobs) ?? true;
    examUpdates = p.getBool(_kExams) ?? true;
    reminders = p.getBool(_kReminders) ?? true;
    _asked = p.getBool(_kAsked) ?? false;
    _promptDismissed = p.getBool(_kPromptDismissed) ?? false;
    _topics = (p.getStringList(_kTopics) ?? const []).toSet();
    _registeredUid = p.getString(_kRegistered);
  }

  Future<void> _initFirebase() async {
    try {
      await Firebase.initializeApp().timeout(const Duration(seconds: 8));
      _available = true;
      notifyListeners();
    } catch (e) {
      debugPrint('[push] Firebase unavailable: $e');
    }
  }

  /// Starts listening once the first screen is up (after runApp).
  Future<void> start() async {
    await (_firebase ??= _initFirebase());
    if (!_available || _started) return;
    _started = true;
    final m = FirebaseMessaging.instance;
    try {
      _initialTap = _tapOf(await m.getInitialMessage());
    } catch (_) {}
    FirebaseMessaging.onMessageOpenedApp.listen((msg) {
      final t = _tapOf(msg);
      if (t != null) _taps.add(t);
    });
    FirebaseMessaging.onMessage.listen((msg) {
      final t = _tapOf(msg);
      if (t != null) _foreground.add(t);
    });
    // Classic FCM registration tokens: what the Worker's HTTP v1 `message.token` sends to.
    // (The plugin's newer FID-based register()/onRegistered is not used by the server.)
    // ignore: deprecated_member_use
    m.onTokenRefresh.listen((t) {
      _token = t;
      _schedule();
    });
    AuthService.instance.addListener(_schedule);
    AppLang.instance.addListener(_schedule);
    ProfileStore.instance.addListener(_schedule);
    await refreshPermission();
    try {
      // ignore: deprecated_member_use
      _token = await m.getToken();
      debugPrint('[push] FCM token: $_token');
    } catch (e) {
      debugPrint('[push] no FCM token: $e');
    }
    await _sync();
  }

  /// The tap that launched the app from a terminated state (consumed once).
  PushTap? takeInitialTap() {
    final t = _initialTap;
    _initialTap = null;
    return t;
  }

  PushTap? _tapOf(RemoteMessage? msg) {
    if (msg == null) return null;
    final route = msg.data['route'];
    return PushTap(
      route: route is String && route.startsWith('/') ? route : '/notifications',
      title: msg.notification?.title,
      body: msg.notification?.body,
    );
  }

  Future<void> refreshPermission() async {
    if (!_available) return;
    try {
      final s = await FirebaseMessaging.instance.getNotificationSettings();
      _allowed = s.authorizationStatus == AuthorizationStatus.authorized || s.authorizationStatus == AuthorizationStatus.provisional;
    } catch (_) {}
    notifyListeners();
  }

  /// Shows Android's "Allow notifications?" dialog (13+). Returns whether they are allowed now.
  Future<bool> requestPermission() async {
    if (!_available) return false;
    try {
      final s = await FirebaseMessaging.instance.requestPermission();
      _allowed = s.authorizationStatus == AuthorizationStatus.authorized || s.authorizationStatus == AuthorizationStatus.provisional;
    } catch (_) {}
    _asked = true;
    final p = await SharedPreferences.getInstance();
    await p.setBool(_kAsked, true);
    if (_allowed) {
      _promptDismissed = true;
      await p.setBool(_kPromptDismissed, true);
    }
    notifyListeners();
    _schedule();
    return _allowed;
  }

  Future<void> dismissPrompt() async {
    _promptDismissed = true;
    notifyListeners();
    final p = await SharedPreferences.getInstance();
    await p.setBool(_kPromptDismissed, true);
  }

  Future<void> setPrefs({bool? jobs, bool? exams, bool? deadlineReminders}) async {
    newJobs = jobs ?? newJobs;
    examUpdates = exams ?? examUpdates;
    reminders = deadlineReminders ?? reminders;
    notifyListeners();
    final p = await SharedPreferences.getInstance();
    await p.setBool(_kJobs, newJobs);
    await p.setBool(_kExams, examUpdates);
    await p.setBool(_kReminders, reminders);
    await _sync();
  }

  void _schedule() {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 600), _sync);
  }

  bool _syncing = false;
  bool _again = false;

  /// Brings topics and the device registration in line with the current settings.
  Future<void> _sync() async {
    if (!_available || !_started) return;
    if (_syncing) {
      _again = true;
      return;
    }
    _syncing = true;
    try {
      await _syncTopics();
      await _syncDevice();
    } catch (e) {
      debugPrint('[push] sync failed: $e');
    } finally {
      _syncing = false;
      if (_again) {
        _again = false;
        _schedule();
      }
    }
  }

  Future<Set<String>> _wantedTopics() async {
    final want = <String>{'all', AppLang.instance.np ? 'lang_np' : 'lang_en'};
    if (newJobs) want.add('vacancies');
    if (examUpdates) {
      want.add('exams');
      final slug = await _resolveExamSlug();
      if (slug != null) want.add('exam_${topicSafe(slug)}');
    }
    return want;
  }

  Future<void> _syncTopics() async {
    final want = await _wantedTopics();
    final m = FirebaseMessaging.instance;
    var changed = false;
    for (final t in want.difference(_topics)) {
      await m.subscribeToTopic(t);
      _topics.add(t);
      changed = true;
    }
    for (final t in _topics.difference(want).toList()) {
      await m.unsubscribeFromTopic(t);
      _topics.remove(t);
      changed = true;
    }
    if (changed) {
      final p = await SharedPreferences.getInstance();
      await p.setStringList(_kTopics, _topics.toList()..sort());
      debugPrint('[push] topics: ${_topics.toList()..sort()}');
    }
  }

  Future<void> _syncDevice() async {
    final uid = AuthService.instance.user?.uid;
    final token = _token;
    final p = await SharedPreferences.getInstance();
    if (uid == null) {
      // Signed out: forget this device on the server.
      if (_registeredUid != null && token != null) {
        try {
          await Api.instance.unregisterDevice(token);
        } catch (_) {}
      }
      _registeredUid = null;
      _registeredKey = null;
      await p.remove(_kRegistered);
      return;
    }
    if (token == null) return;
    final body = {
      'token': token,
      'platform': 'android',
      'lang': AppLang.instance.code,
      'topics': _topics.toList()..sort(),
      'deadlineReminders': reminders,
      'appVersion': '1.2.0',
    };
    final key = '$uid|${body.toString()}';
    if (key == _registeredKey) return;
    await Api.instance.registerDevice(body);
    _registeredKey = key;
    _registeredUid = uid;
    await p.setString(_kRegistered, uid);
  }

  /// `exam_<slug>` for the profile's target exam, matched against the question bank's exams.
  Future<String?> _resolveExamSlug() async {
    final profile = ProfileStore.instance.profile ?? await ProfileStore.instance.load();
    final pref = profile?.preferredExam?.trim();
    if (pref == null || pref.isEmpty) return null;
    if (pref == _examSlugFor) return _examSlug;
    try {
      final exams = QuizExam.group(await Api.instance.quizSets());
      _examSlug = examSlugFor(pref, exams.map((e) => (e.slug, [e.slug, e.shortName, e.name, e.shortNameNp, e.nameNp])));
      _examSlugFor = pref;
    } catch (_) {
      return _examSlug;
    }
    return _examSlug;
  }
}

/// Same rule as the Worker's `topicSafe`.
String topicSafe(String s) {
  final t = s.toLowerCase().replaceAll(RegExp(r'[^a-z0-9\-_.~]'), '_');
  return t.length > 80 ? t.substring(0, 80) : t;
}

/// The exam whose name or slug appears in a free-text "target exam" (e.g. "Lok Sewa (PSC) - Kharidar").
String? examSlugFor(String preferred, Iterable<(String, List<String?>)> exams) {
  String norm(String s) => s.toLowerCase().replaceAll(RegExp(r'[\s\-_().,/]+'), '');
  final p = norm(preferred);
  if (p.length < 4) return null;
  for (final (slug, names) in exams) {
    for (final n in names) {
      if (n == null) continue;
      final c = norm(n);
      if (c.length >= 4 && (p.contains(c) || c.contains(p))) return slug;
    }
  }
  return null;
}
