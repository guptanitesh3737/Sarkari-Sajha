import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// App language, like the website's EN / नेपाली switch (`lang` in App.tsx).
/// Saved on the device; the whole app rebuilds when it changes.
class AppLang extends ChangeNotifier {
  AppLang._();
  static final AppLang instance = AppLang._();

  static const _k = 'app.lang';
  bool _np = false;

  /// True when the app shows Nepali.
  bool get np => _np;
  String get code => _np ? 'np' : 'en';

  Future<void> load() async {
    final p = await SharedPreferences.getInstance();
    _np = p.getString(_k) == 'np';
  }

  Future<void> setNepali(bool v) async {
    if (v == _np) return;
    _np = v;
    notifyListeners();
    final p = await SharedPreferences.getInstance();
    await p.setString(_k, v ? 'np' : 'en');
  }
}

/// Pick the English or Nepali copy (the site's `L(lang)(en, np)`).
String tr(String en, String np) => AppLang.instance.np ? np : en;

const _npDigits = '०१२३४५६७८९';

/// Devanagari digits in Nepali mode (the site's `num()`).
String trNum(Object v) {
  final s = '$v';
  if (!AppLang.instance.np) return s;
  return s.replaceAllMapped(RegExp(r'[0-9]'), (m) => _npDigits[int.parse(m[0]!)]);
}
