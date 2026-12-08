import 'package:intl/intl.dart';

/// Where a vacancy stands relative to its application deadline.
enum DeadlineStatus { open, closingSoon, closed, unknown }

/// Days before the deadline at which a vacancy counts as "closing soon".
const int closingSoonDays = 7;

/// Parses `YYYY-MM-DD` (or a full ISO timestamp) into a local calendar date.
/// Returns null for empty or unparseable input.
DateTime? parseDay(String? raw) {
  if (raw == null) return null;
  final s = raw.trim();
  if (s.isEmpty) return null;
  final m = RegExp(r'^(\d{4})-(\d{2})-(\d{2})').firstMatch(s);
  if (m == null) return null;
  final y = int.parse(m.group(1)!);
  final mo = int.parse(m.group(2)!);
  final d = int.parse(m.group(3)!);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return DateTime(y, mo, d);
}

DateTime _dateOnly(DateTime d) => DateTime(d.year, d.month, d.day);

/// Whole days from [today] until [deadline] (negative once passed).
int daysUntil(DateTime deadline, {DateTime? today}) {
  final t = _dateOnly(today ?? DateTime.now());
  // Use UTC to avoid DST shifting the difference by an hour.
  final a = DateTime.utc(t.year, t.month, t.day);
  final b = DateTime.utc(deadline.year, deadline.month, deadline.day);
  return b.difference(a).inDays;
}

/// Deadline status: the deadline day itself still counts as open.
DeadlineStatus deadlineStatus(DateTime? deadline, {DateTime? today}) {
  if (deadline == null) return DeadlineStatus.unknown;
  final left = daysUntil(deadline, today: today);
  if (left < 0) return DeadlineStatus.closed;
  if (left <= closingSoonDays) return DeadlineStatus.closingSoon;
  return DeadlineStatus.open;
}

String statusLabel(DeadlineStatus s) => switch (s) {
      DeadlineStatus.open => 'Open',
      DeadlineStatus.closingSoon => 'Closing soon',
      DeadlineStatus.closed => 'Closed',
      DeadlineStatus.unknown => 'Date TBA',
    };

/// Short human text such as "Closes today", "5 days left", "Closed 3 Sep".
String deadlineHint(DateTime? deadline, {DateTime? today}) {
  if (deadline == null) return 'Deadline not announced';
  final left = daysUntil(deadline, today: today);
  if (left < 0) return 'Closed ${formatDay(deadline)}';
  if (left == 0) return 'Closes today';
  if (left == 1) return '1 day left';
  if (left <= 30) return '$left days left';
  return 'Until ${formatDay(deadline)}';
}

String formatDay(DateTime? d, {bool withYear = false}) {
  if (d == null) return '—';
  return DateFormat(withYear ? 'd MMM yyyy' : 'd MMM').format(d);
}

/// Formats a raw date string, falling back to the raw text when unparseable.
String formatRaw(String? raw) {
  final d = parseDay(raw);
  if (d != null) return formatDay(d, withYear: true);
  return (raw == null || raw.trim().isEmpty) ? '—' : raw;
}
