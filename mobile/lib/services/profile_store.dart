import 'package:flutter/foundation.dart';

import '../models/user.dart';
import 'api.dart';
import 'api_cache.dart';
import 'auth.dart';

/// The signed-in user's profile, shared by Profile, match % and recommendations.
class ProfileStore extends ChangeNotifier {
  ProfileStore._() {
    AuthService.instance.addListener(_onAuth);
  }
  static final ProfileStore instance = ProfileStore._();

  UserProfile? _profile;
  String? _for;
  Future<UserProfile?>? _loading;

  UserProfile? get profile => AuthService.instance.user?.uid == _for ? _profile : null;

  String? _lastUid = AuthService.instance.user?.uid;

  void _onAuth() {
    final uid = AuthService.instance.user?.uid;
    // Signed out (or switched account): drop the copy saved on this device for the old account.
    if (_lastUid != null && _lastUid != uid) ApiCache.instance.remove(Api.profileCacheKey(_lastUid!));
    _lastUid = uid;
    if (uid != _for) {
      _profile = null;
      _for = null;
      _fresh = false;
      notifyListeners();
    }
  }

  /// Loads once per user (quietly null when signed out or on error) unless [force].
  /// The copy saved on the device shows at once (match %, push topics) while it loads.
  Future<UserProfile?> load({bool force = false}) {
    final uid = AuthService.instance.user?.uid;
    if (uid == null) return Future.value(null);
    if (!force && _for == uid && _profile != null && _fresh) return Future.value(_profile);
    if (_profile == null) {
      Api.instance.savedProfile(uid).then((p) {
        if (p != null && _profile == null && AuthService.instance.user?.uid == uid) {
          _profile = p;
          _for = uid;
          notifyListeners();
        }
      });
    }
    return _loading ??= Api.instance.profile().then<UserProfile?>((p) {
      set(p);
      return p;
    }).catchError((_) => _for == uid ? _profile : null).whenComplete(() => _loading = null);
  }

  /// True once the server's copy has arrived this run (not just the saved one).
  bool _fresh = false;

  void set(UserProfile p) {
    _fresh = true;
    _profile = p;
    _for = AuthService.instance.user?.uid;
    notifyListeners();
  }
}
