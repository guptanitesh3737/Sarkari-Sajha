import 'package:flutter/foundation.dart';

import '../models/user.dart';
import 'api.dart';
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

  void _onAuth() {
    if (AuthService.instance.user?.uid != _for) {
      _profile = null;
      _for = null;
      notifyListeners();
    }
  }

  /// Loads once per user (quietly null when signed out or on error) unless [force].
  Future<UserProfile?> load({bool force = false}) {
    final uid = AuthService.instance.user?.uid;
    if (uid == null) return Future.value(null);
    if (!force && _for == uid && _profile != null) return Future.value(_profile);
    return _loading ??= Api.instance.profile().then<UserProfile?>((p) {
      set(p);
      return p;
    }).catchError((_) => null).whenComplete(() => _loading = null);
  }

  void set(UserProfile p) {
    _profile = p;
    _for = AuthService.instance.user?.uid;
    notifyListeners();
  }
}
