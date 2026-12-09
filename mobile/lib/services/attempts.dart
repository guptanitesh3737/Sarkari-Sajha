import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import 'api.dart';
import 'auth.dart';

/// The signed-in user's quiz attempts, shared by the Quiz tab (ticks, best score,
/// "Reattempt") and the Profile tab (test history). Reloaded on sign-in/out and
/// after every submitted quiz.
class AttemptStore extends ChangeNotifier {
  AttemptStore._() {
    AuthService.instance.addListener(_onAuth);
    _signedIn = AuthService.instance.isSignedIn;
  }
  static final AttemptStore instance = AttemptStore._();

  bool _signedIn = false;
  bool loading = false;
  bool loaded = false;
  Object? error;
  List<QuizAttemptSummary> attempts = const [];
  Map<String, SetProgress> _bySet = const {};

  SetProgress? progressOf(String setId) => _bySet[setId];
  int doneIn(Iterable<QuizSet> sets) => sets.where((s) => _bySet.containsKey(s.id)).length;

  void _onAuth() {
    final now = AuthService.instance.isSignedIn;
    if (now == _signedIn) return;
    _signedIn = now;
    if (now) {
      refresh();
    } else {
      _set(const []);
      loaded = false;
    }
  }

  /// Loads once; later calls are no-ops unless [force].
  Future<void> ensureLoaded() async {
    if (!loaded && !loading) await refresh();
  }

  Future<void> refresh() async {
    if (!AuthService.instance.isSignedIn) return;
    loading = true;
    error = null;
    notifyListeners();
    try {
      _set(await Api.instance.quizAttempts());
      loaded = true;
    } catch (e) {
      error = e;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  void _set(List<QuizAttemptSummary> list) {
    attempts = list;
    final map = <String, SetProgress>{};
    for (final a in list) {
      final p = map[a.quizSetId];
      // list is newest first, so the first one seen is the latest
      map[a.quizSetId] = p == null
          ? SetProgress(1, a.percentage, a)
          : SetProgress(p.count + 1, a.percentage > p.best ? a.percentage : p.best, p.last);
    }
    _bySet = map;
    notifyListeners();
  }
}
