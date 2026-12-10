import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import '../config.dart';

class AuthException implements Exception {
  AuthException(this.message, [this.code]);
  final String message;
  /// Raw Identity Toolkit code (e.g. EMAIL_NOT_FOUND) when the error came from Firebase.
  final String? code;
  @override
  String toString() => message;
}

class AuthUser {
  AuthUser({required this.uid, required this.email, this.displayName});
  final String uid;
  final String email;
  final String? displayName;
}

/// Firebase Auth over the Identity Toolkit REST API (no native SDK).
class AuthService extends ChangeNotifier {
  AuthService._({http.Client? client}) : _http = client ?? http.Client();
  static final AuthService instance = AuthService._();

  /// A separate instance over a fake HTTP client (tests only).
  @visibleForTesting
  factory AuthService.forTesting(http.Client client) => AuthService._(client: client);

  final http.Client _http;

  static const _kRefresh = 'auth.refreshToken';
  static const _kUid = 'auth.uid';
  static const _kEmail = 'auth.email';
  static const _kName = 'auth.name';

  AuthUser? _user;
  String? _idToken;
  String? _refreshToken;
  DateTime? _expiresAt;
  Future<String?>? _refreshing;
  bool _ready = false;

  AuthUser? get user => _user;
  bool get isSignedIn => _user != null;
  bool get isReady => _ready;

  // `--dart-define=AUTH_HOST=...` points sign-in at the local Auth emulator (testing only).
  static const _authHost = String.fromEnvironment('AUTH_HOST', defaultValue: 'https:/');
  static const _identity = '$_authHost/identitytoolkit.googleapis.com/v1';
  static const _secureToken = '$_authHost/securetoken.googleapis.com/v1/token';

  Uri _idUri(String method) => Uri.parse('$_identity/accounts:$method?key=${AppConfig.firebaseApiKey}');

  /// Restores a saved session. The ID token is refreshed lazily on first use.
  Future<void> restore() async {
    final p = await SharedPreferences.getInstance();
    final refresh = p.getString(_kRefresh);
    final uid = p.getString(_kUid);
    if (refresh != null && uid != null) {
      _refreshToken = refresh;
      _user = AuthUser(uid: uid, email: p.getString(_kEmail) ?? '', displayName: p.getString(_kName));
    }
    _ready = true;
    notifyListeners();
  }

  Future<void> signIn(String email, String password) async {
    final j = await _post(_idUri('signInWithPassword'), {
      'email': email.trim(),
      'password': password,
      'returnSecureToken': true,
    });
    await _adopt(j);
  }

  Future<void> signUp(String name, String email, String password) async {
    final j = await _post(_idUri('signUp'), {
      'email': email.trim(),
      'password': password,
      'returnSecureToken': true,
    });
    await _adopt(j);
    final n = name.trim();
    if (n.isNotEmpty) {
      try {
        await _post(_idUri('update'), {'idToken': _idToken, 'displayName': n, 'returnSecureToken': false});
        _user = AuthUser(uid: _user!.uid, email: _user!.email, displayName: n);
        await _persist();
        notifyListeners();
      } catch (_) {
        // The display name is cosmetic; the account already exists.
      }
    }
  }

  bool _googleReady = false;

  /// "Continue with Google": the Android account picker, then Firebase Auth's
  /// signInWithIdp with the Google ID token. Returns false if the user backed out.
  Future<bool> signInWithGoogle() async {
    final g = GoogleSignIn.instance;
    final GoogleSignInAccount account;
    try {
      if (!_googleReady) {
        await g.initialize(serverClientId: AppConfig.googleServerClientId);
        _googleReady = true;
      }
      account = await g.authenticate(scopeHint: const ['email']);
    } on GoogleSignInException catch (e) {
      if (e.code == GoogleSignInExceptionCode.canceled || e.code == GoogleSignInExceptionCode.interrupted) return false;
      throw AuthException(e.code == GoogleSignInExceptionCode.clientConfigurationError || e.code == GoogleSignInExceptionCode.providerConfigurationError
          ? 'Google sign-in is not set up for this app build yet. Please use email for now.'
          : 'Google sign-in did not finish (${e.code.name}). Please try again.');
    } catch (_) {
      throw AuthException('Google sign-in is not available on this device. Please use email.');
    }
    final idToken = account.authentication.idToken;
    if (idToken == null || idToken.isEmpty) {
      throw AuthException('Google did not return a sign-in token. Please try again.');
    }
    await signInWithGoogleIdToken(idToken);
    return true;
  }

  /// Exchanges a Google ID token for a Firebase session (Identity Toolkit `accounts:signInWithIdp`).
  @visibleForTesting
  Future<void> signInWithGoogleIdToken(String idToken) async {
    final j = await _post(_idUri('signInWithIdp'), {
      'postBody': 'id_token=${Uri.encodeQueryComponent(idToken)}&providerId=google.com',
      'requestUri': 'http://localhost',
      'returnSecureToken': true,
      'returnIdpCredential': true,
    });
    if (j['idToken'] == null || j['localId'] == null) {
      // needConfirmation: the email belongs to an account that has not linked Google.
      throw AuthException(j['needConfirmation'] == true
          ? 'This email already has a SarkariSajha account. Sign in with your email and password.'
          : 'Google sign-in failed. Please try again.');
    }
    await _adopt(j);
  }

  // Firebase (free on Spark: 1,000 verification and 150 reset emails a day) sends these first.
  // Only when Firebase cannot send (e.g. its daily quota is used up) does the Worker send a
  // branded copy through Zoho ZeptoMail, which costs credits.
  static bool _firebaseCouldNotSend(AuthException e) {
    final c = (e.code ?? '').split(' ').first.split(':').first.trim();
    return c.isNotEmpty && !const {'EMAIL_NOT_FOUND', 'INVALID_EMAIL', 'MISSING_EMAIL', 'USER_DISABLED', 'INVALID_ID_TOKEN', 'USER_NOT_FOUND'}.contains(c);
  }

  /// Branded email via the Worker. Returns false if the Worker could not send it.
  Future<bool> _sendBranded(String kind, {String? email, String? idToken}) async {
    try {
      final res = await _http
          .post(Uri.parse('${AppConfig.apiBase}/auth/email-link'),
              headers: {'Content-Type': 'application/json', if (idToken != null) 'Authorization': 'Bearer $idToken'},
              body: jsonEncode({'kind': kind, 'email': ?email}))
          .timeout(const Duration(seconds: 20));
      return res.statusCode == 200;
    } catch (_) {
      return false;
    }
  }

  Future<void> sendPasswordReset(String email) async {
    try {
      await _post(_idUri('sendOobCode'), {'requestType': 'PASSWORD_RESET', 'email': email.trim()});
    } on AuthException catch (e) {
      if (!_firebaseCouldNotSend(e) || !await _sendBranded('reset', email: email.trim())) rethrow;
    }
  }

  /// Whether the signed-in account's email is verified (null if unknown).
  Future<bool?> emailVerified() async {
    final t = await idToken();
    if (t == null) return null;
    try {
      final j = await _post(_idUri('lookup'), {'idToken': t});
      final users = j['users'];
      if (users is List && users.isNotEmpty && users.first is Map) return (users.first as Map)['emailVerified'] == true;
    } catch (_) {}
    return null;
  }

  /// Sends the "verify your email" link to the signed-in account.
  Future<void> sendVerificationEmail() async {
    final t = await idToken();
    if (t == null) throw AuthException('Please sign in first.');
    try {
      await _post(_idUri('sendOobCode'), {'requestType': 'VERIFY_EMAIL', 'idToken': t});
    } on AuthException catch (e) {
      if (!_firebaseCouldNotSend(e) || !await _sendBranded('verify', idToken: t)) rethrow;
    }
  }

  Future<void> signOut() async {
    // Also forget the Google account choice, so the next "Continue with Google" asks again.
    try {
      if (!_googleReady) {
        await GoogleSignIn.instance.initialize(serverClientId: AppConfig.googleServerClientId);
        _googleReady = true;
      }
      await GoogleSignIn.instance.signOut();
    } catch (_) {
      // Google Sign-In unavailable (tests, devices without Play services).
    }
    _user = null;
    _idToken = null;
    _refreshToken = null;
    _expiresAt = null;
    final p = await SharedPreferences.getInstance();
    await Future.wait([p.remove(_kRefresh), p.remove(_kUid), p.remove(_kEmail), p.remove(_kName)]);
    notifyListeners();
  }

  void updateDisplayName(String? name) {
    if (_user == null) return;
    _user = AuthUser(uid: _user!.uid, email: _user!.email, displayName: name);
    _persist();
    notifyListeners();
  }

  /// The current ID token if it is still valid, without touching the network (else null).
  String? get cachedIdToken {
    final fresh = _idToken != null &&
        _expiresAt != null &&
        DateTime.now().isBefore(_expiresAt!.subtract(const Duration(minutes: 1)));
    return fresh ? _idToken : null;
  }

  /// A valid ID token, refreshing it if it expires within a minute.
  /// Returns null when signed out. Signs out if the refresh token was revoked.
  Future<String?> idToken({bool forceRefresh = false}) async {
    if (_refreshToken == null) return null;
    final fresh = _idToken != null &&
        _expiresAt != null &&
        DateTime.now().isBefore(_expiresAt!.subtract(const Duration(minutes: 1)));
    if (fresh && !forceRefresh) return _idToken;
    return _refreshing ??= _refresh().whenComplete(() => _refreshing = null);
  }

  Future<String?> _refresh() async {
    final res = await _http.post(
      Uri.parse('$_secureToken?key=${AppConfig.firebaseApiKey}'),
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: {'grant_type': 'refresh_token', 'refresh_token': _refreshToken!},
    ).timeout(const Duration(seconds: 20));
    final j = _decode(res.body);
    if (res.statusCode != 200) {
      final code = _errorCode(j);
      if (code.contains('TOKEN_EXPIRED') || code.contains('INVALID_REFRESH_TOKEN') ||
          code.contains('USER_NOT_FOUND') || code.contains('USER_DISABLED')) {
        await signOut();
        return null;
      }
      throw AuthException(friendlyAuthError(code));
    }
    _idToken = j['id_token'] as String?;
    _refreshToken = (j['refresh_token'] as String?) ?? _refreshToken;
    final secs = int.tryParse('${j['expires_in']}') ?? 3600;
    _expiresAt = DateTime.now().add(Duration(seconds: secs));
    await _persist();
    return _idToken;
  }

  Future<void> _adopt(Map<String, dynamic> j) async {
    _idToken = j['idToken'] as String?;
    _refreshToken = j['refreshToken'] as String?;
    final secs = int.tryParse('${j['expiresIn']}') ?? 3600;
    _expiresAt = DateTime.now().add(Duration(seconds: secs));
    final name = (j['displayName'] as String?)?.trim();
    _user = AuthUser(
      uid: j['localId'] as String,
      email: (j['email'] as String?) ?? '',
      displayName: (name == null || name.isEmpty) ? null : name,
    );
    await _persist();
    notifyListeners();
  }

  Future<void> _persist() async {
    final p = await SharedPreferences.getInstance();
    if (_refreshToken != null) await p.setString(_kRefresh, _refreshToken!);
    if (_user != null) {
      await p.setString(_kUid, _user!.uid);
      await p.setString(_kEmail, _user!.email);
      if (_user!.displayName != null) {
        await p.setString(_kName, _user!.displayName!);
      } else {
        await p.remove(_kName);
      }
    }
  }

  Future<Map<String, dynamic>> _post(Uri uri, Map<String, dynamic> body) async {
    final http.Response res;
    try {
      res = await _http
          .post(uri, headers: {'Content-Type': 'application/json'}, body: jsonEncode(body))
          .timeout(const Duration(seconds: 20));
    } on TimeoutException {
      throw AuthException('The request timed out. Check your connection and try again.');
    } catch (_) {
      throw AuthException('Could not reach the sign-in service. Check your connection.');
    }
    final j = _decode(res.body);
    if (res.statusCode != 200) {
      final code = _errorCode(j);
      throw AuthException(friendlyAuthError(code), code);
    }
    return j;
  }

  static Map<String, dynamic> _decode(String body) {
    try {
      final v = jsonDecode(body);
      return v is Map<String, dynamic> ? v : <String, dynamic>{};
    } catch (_) {
      return <String, dynamic>{};
    }
  }

  static String _errorCode(Map<String, dynamic> j) {
    final e = j['error'];
    if (e is Map && e['message'] is String) return e['message'] as String;
    if (e is String) return e;
    return 'UNKNOWN';
  }
}

/// Maps Identity Toolkit error codes to plain English.
String friendlyAuthError(String code) {
  final c = code.split(' ').first.split(':').first.trim();
  switch (c) {
    case 'EMAIL_NOT_FOUND':
    case 'INVALID_PASSWORD':
    case 'INVALID_LOGIN_CREDENTIALS':
      return 'Email or password is incorrect.';
    case 'EMAIL_EXISTS':
      return 'An account with this email already exists. Try signing in.';
    case 'INVALID_EMAIL':
      return 'Enter a valid email address.';
    case 'WEAK_PASSWORD':
      return 'Password must be at least 6 characters.';
    case 'MISSING_PASSWORD':
      return 'Enter your password.';
    case 'USER_DISABLED':
      return 'This account has been disabled.';
    case 'TOO_MANY_ATTEMPTS_TRY_LATER':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'OPERATION_NOT_ALLOWED':
    case 'PASSWORD_LOGIN_DISABLED':
      return 'This sign-in method is not enabled for this app yet.';
    case 'INVALID_IDP_RESPONSE':
    case 'INVALID_ID_TOKEN':
      return 'Google sign-in could not be verified. Please try again.';
    case 'FEDERATED_USER_ID_ALREADY_LINKED':
    case 'EMAIL_EXISTS_WITH_DIFFERENT_CREDENTIAL':
      return 'This email already has a SarkariSajha account. Sign in with your email and password.';
    default:
      return 'Something went wrong ($c). Please try again.';
  }
}
