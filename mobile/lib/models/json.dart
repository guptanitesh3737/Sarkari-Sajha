/// Tolerant JSON readers. The API's documents were written by several tools
/// over time, so a field can be a string, a number or missing.
library;

typedef Json = Map<String, dynamic>;

String? str(dynamic v) {
  if (v == null) return null;
  if (v is String) {
    final t = v.trim();
    return t.isEmpty ? null : t;
  }
  if (v is num || v is bool) return v.toString();
  return null;
}

/// First non-empty string among [values].
String? firstStr(List<dynamic> values) {
  for (final v in values) {
    final s = str(v);
    if (s != null) return s;
  }
  return null;
}

int? intOf(dynamic v) {
  if (v == null) return null;
  if (v is int) return v;
  if (v is num) return v.round();
  if (v is String) return int.tryParse(v.trim()) ?? double.tryParse(v.trim())?.round();
  return null;
}

double? doubleOf(dynamic v) {
  if (v == null) return null;
  if (v is num) return v.toDouble();
  if (v is String) return double.tryParse(v.trim());
  return null;
}

List<String> strList(dynamic v) {
  if (v is List) {
    return v.map(str).whereType<String>().toList();
  }
  final s = str(v);
  return s == null ? const [] : [s];
}

Json? mapOf(dynamic v) => v is Map ? v.cast<String, dynamic>() : null;

List<Json> mapList(dynamic v) =>
    v is List ? v.whereType<Map>().map((m) => m.cast<String, dynamic>()).toList() : const [];

/// Values the editors use when the official notice is silent; hide them.
bool isPlaceholder(String? s) {
  if (s == null) return true;
  final l = s.toLowerCase();
  return l.startsWith('not specified') || l == 'n/a' || l == 'na' || l == '-';
}
