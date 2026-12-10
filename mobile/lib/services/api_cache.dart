import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

/// Last good copy of API responses, kept as files in the app's support folder so
/// screens can draw saved data the moment the app opens (and when offline), then
/// swap in the fresh copy. Never throws: a cache problem just means "no copy".
class ApiCache {
  ApiCache._();
  static final ApiCache instance = ApiCache._();

  Future<Directory?>? _dir;

  /// Tests (and platforms without path_provider) run without a disk cache.
  @visibleForTesting
  static bool enabled = true;

  Future<Directory?> _folder() => _dir ??= () async {
        if (!enabled) return null;
        try {
          final base = await getApplicationSupportDirectory();
          final d = Directory('${base.path}/api_cache');
          await d.create(recursive: true);
          return d;
        } catch (_) {
          return null;
        }
      }();

  /// Starts locating the folder early (one platform-channel hop), off the first frame.
  void warmUp() => _folder();

  File _file(Directory d, String key) => File('${d.path}/${_hash(key)}.json');

  /// The saved body for [key], or null.
  Future<String?> read(String key) async {
    final d = await _folder();
    if (d == null) return null;
    try {
      final f = _file(d, key);
      if (!await f.exists()) return null;
      return await f.readAsString();
    } catch (_) {
      return null;
    }
  }

  /// Saves [body] for [key] (write to a temp file, then rename, so a crash never leaves half a file).
  Future<void> write(String key, String body) async {
    final d = await _folder();
    if (d == null) return;
    try {
      final f = _file(d, key);
      final tmp = File('${f.path}.tmp');
      await tmp.writeAsString(body, flush: true);
      await tmp.rename(f.path);
    } catch (_) {}
  }

  Future<void> remove(String key) async {
    final d = await _folder();
    if (d == null) return;
    try {
      final f = _file(d, key);
      if (await f.exists()) await f.delete();
    } catch (_) {}
  }

  /// Two 32-bit FNV-1a hashes of the key (different seeds), stable across runs
  /// (String.hashCode is not guaranteed to be).
  static String _hash(String key) {
    final bytes = utf8.encode(key);
    String fnv(int seed) {
      var h = seed;
      for (final b in bytes) {
        h ^= b;
        h = (h * 0x01000193) & 0xFFFFFFFF;
      }
      return h.toRadixString(16).padLeft(8, '0');
    }

    return '${fnv(0x811c9dc5)}${fnv(0x050c5d1f)}';
  }
}
