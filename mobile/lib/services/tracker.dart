import 'package:flutter/foundation.dart';

import '../models/user.dart';
import 'api.dart';
import 'auth.dart';

/// The signed-in user's saved/tracked vacancies, shared across screens.
class Tracker extends ChangeNotifier {
  Tracker._() {
    AuthService.instance.addListener(_onAuth);
  }
  static final Tracker instance = Tracker._();

  List<TrackedApplication> _items = const [];
  bool _loaded = false;
  String? _uid;

  List<TrackedApplication> get items => _items;
  bool get loaded => _loaded;

  TrackedApplication? forVacancy(String vacancyId) {
    for (final a in _items) {
      if (a.vacancyId == vacancyId) return a;
    }
    return null;
  }

  void _onAuth() {
    final uid = AuthService.instance.user?.uid;
    if (uid == _uid) return;
    _uid = uid;
    _items = const [];
    _loaded = false;
    notifyListeners();
    if (uid != null) refresh().catchError((_) {});
  }

  Future<void> refresh() async {
    if (!AuthService.instance.isSignedIn) return;
    _items = await Api.instance.applications();
    _loaded = true;
    notifyListeners();
  }

  /// Saves or unsaves; returns the new saved state.
  Future<bool> toggle(String vacancyId) async {
    final existing = forVacancy(vacancyId);
    if (existing != null) {
      await Api.instance.deleteApplication(existing.id);
      _items = _items.where((a) => a.id != existing.id).toList();
      notifyListeners();
      Api.instance.trackSave(vacancyId, saved: false);
      return false;
    }
    final created = await Api.instance.saveApplication(vacancyId);
    _items = [created, ..._items];
    notifyListeners();
    Api.instance.trackSave(vacancyId, saved: true);
    return true;
  }
}
