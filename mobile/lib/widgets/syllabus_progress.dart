import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/syllabus.dart';

/// "I have studied this unit" ticks for the syllabus checklist, kept on this phone.
class SyllabusProgress extends ChangeNotifier {
  SyllabusProgress._();
  static final instance = SyllabusProgress._();

  static const _prefsKey = 'syllabus_studied_v1';
  final Set<String> _done = {};
  Future<void>? _loading;

  Future<void> ensureLoaded() => _loading ??= _load();

  Future<void> _load() async {
    try {
      final p = await SharedPreferences.getInstance();
      _done.addAll(p.getStringList(_prefsKey) ?? const []);
      notifyListeners();
    } catch (_) {
      // Ticks are a convenience; never block the syllabus on them.
    }
  }

  static String keyOf(SyllabusPost post, int paperIndex, SyllabusChapter ch) =>
      '${post.id}|$paperIndex|${ch.number ?? ''}|${ch.title}';

  bool isDone(String key) => _done.contains(key);

  Future<void> toggle(String key) async {
    _done.contains(key) ? _done.remove(key) : _done.add(key);
    notifyListeners();
    try {
      final p = await SharedPreferences.getInstance();
      await p.setStringList(_prefsKey, _done.toList());
    } catch (_) {}
  }

  /// (studied, total) units of one exam.
  (int, int) countFor(SyllabusPost post) {
    var done = 0, total = 0;
    for (var pi = 0; pi < post.papers.length; pi++) {
      for (final ch in post.papers[pi].chapters) {
        total++;
        if (_done.contains(keyOf(post, pi, ch))) done++;
      }
    }
    return (done, total);
  }
}
