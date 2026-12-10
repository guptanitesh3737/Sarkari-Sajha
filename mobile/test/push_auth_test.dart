import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarkari_sajha/services/auth.dart';
import 'package:sarkari_sajha/services/push.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('Google sign-in REST exchange', () {
    test('posts the Google ID token to accounts:signInWithIdp and adopts the session', () async {
      late http.Request sent;
      final auth = AuthService.forTesting(MockClient((req) async {
        sent = req;
        return http.Response(
          jsonEncode({
            'idToken': 'firebase-id-token',
            'refreshToken': 'refresh-1',
            'expiresIn': '3600',
            'localId': 'uid_123',
            'email': 'asha@example.com',
            'displayName': 'Asha',
            'providerId': 'google.com',
          }),
          200,
        );
      }));

      await auth.signInWithGoogleIdToken('google.jwt.value');

      expect(sent.method, 'POST');
      expect(sent.url.path, endsWith('/v1/accounts:signInWithIdp'));
      expect(sent.url.queryParameters['key'], isNotEmpty);
      final body = jsonDecode(sent.body) as Map<String, dynamic>;
      expect(body['postBody'], 'id_token=google.jwt.value&providerId=google.com');
      expect(body['requestUri'], 'http://localhost');
      expect(body['returnSecureToken'], true);
      expect(body['returnIdpCredential'], true);

      expect(auth.user?.uid, 'uid_123');
      expect(auth.user?.email, 'asha@example.com');
      expect(auth.user?.displayName, 'Asha');
      expect(await auth.idToken(), 'firebase-id-token');
      final prefs = await SharedPreferences.getInstance();
      expect(prefs.getString('auth.refreshToken'), 'refresh-1');
    });

    test('an email that already has a password account asks the user to sign in with email', () async {
      final auth = AuthService.forTesting(MockClient((_) async =>
          http.Response(jsonEncode({'needConfirmation': true, 'email': 'a@example.com', 'providerId': 'google.com'}), 200)));
      expect(
        () => auth.signInWithGoogleIdToken('t'),
        throwsA(isA<AuthException>().having((e) => e.message, 'message', contains('email and password'))),
      );
      expect(auth.user, isNull);
    });

    test('a rejected token gives a friendly error', () async {
      final auth = AuthService.forTesting(MockClient((_) async =>
          http.Response(jsonEncode({'error': {'message': 'INVALID_IDP_RESPONSE : bad token'}}), 400)));
      expect(() => auth.signInWithGoogleIdToken('t'), throwsA(isA<AuthException>()));
    });
  });

  group('push topics', () {
    final exams = [
      ('kharidar', <String?>['kharidar', 'Kharidar', 'Kharidar (Non-Technical)', 'खरिदार', null]),
      ('nayab-subba', <String?>['nayab-subba', 'Nayab Subba', 'Nayab Subba (Officer level)', 'नायब सुब्बा', null]),
    ];

    test('target exam text maps to the bank exam slug', () {
      expect(examSlugFor('Lok Sewa (PSC) - Kharidar', exams), 'kharidar');
      expect(examSlugFor('Nayab Subba', exams), 'nayab-subba');
      expect(examSlugFor('नायब सुब्बा', exams), 'nayab-subba');
      expect(examSlugFor('Section Officer', exams), isNull);
      expect(examSlugFor('so', exams), isNull);
    });

    test('topic names match the Worker (topicSafe)', () {
      expect(topicSafe('PSC-SO-7'), 'psc-so-7');
      expect(topicSafe('nayab subba'), 'nayab_subba');
    });
  });
}
