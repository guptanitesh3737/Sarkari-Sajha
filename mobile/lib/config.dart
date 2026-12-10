/// App-wide constants.
///
/// The Firebase key below is the public *web* API key from
/// `firebase-applet-config.json`. It identifies the Firebase project for the
/// Identity Toolkit REST API and is safe to ship in a client app.
class AppConfig {
  AppConfig._();

  static const String appName = 'SarkariSajha';
  static const String siteUrl = 'https://sarkari-sanjha.sarkari-sanjha.workers.dev';
  /// Overridable for local testing only: `--dart-define=API_BASE=...`. Release builds use the live API.
  static const String apiBase = String.fromEnvironment('API_BASE', defaultValue: '$siteUrl/api');

  static const String firebaseApiKey = 'AIzaSyA6cdR_IFfS-aX8mSpADTYrIvAzceIU1pk';

  /// Web OAuth client of the Firebase project: Google Sign-In returns an ID token for this
  /// audience, which Firebase Auth (signInWithIdp) accepts.
  static const String googleServerClientId = '650762660421-6vohua5l7uitb28feh568ghjlqa64usj.apps.googleusercontent.com';

  static const String privacyUrl = '$siteUrl/privacy';
  static const String termsUrl = '$siteUrl/terms';
  static const String aboutUrl = '$siteUrl/about';
  static const String contactUrl = '$siteUrl/contact';

  static String vacancyUrl(String slugOrId) => '$siteUrl/vacancies/${Uri.encodeComponent(slugOrId)}';
}
