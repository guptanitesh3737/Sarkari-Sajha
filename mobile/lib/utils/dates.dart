import 'package:intl/intl.dart';

import '../i18n.dart';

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
      DeadlineStatus.open => tr('Open', 'खुला'),
      DeadlineStatus.closingSoon => tr('Closing soon', 'छिट्टै बन्द हुँदै'),
      DeadlineStatus.closed => tr('Closed', 'बन्द'),
      DeadlineStatus.unknown => tr('Date TBA', 'मिति खुलेको छैन'),
    };

/// Short human text such as "Closes today", "5 days left", "Closed 3 Sep".
String deadlineHint(DateTime? deadline, {DateTime? today}) {
  if (deadline == null) return tr('Deadline not announced', 'अन्तिम मिति घोषणा भएको छैन');
  final left = daysUntil(deadline, today: today);
  if (left < 0) return tr('Closed ${formatDay(deadline)}', '${formatDay(deadline)} मा बन्द');
  if (left == 0) return tr('Closes today', 'आज बन्द हुन्छ');
  if (left == 1) return tr('1 day left', '१ दिन बाँकी');
  if (left <= 30) return tr('$left days left', '${trNum(left)} दिन बाँकी');
  return tr('Until ${formatDay(deadline)}', '${formatDay(deadline)} सम्म');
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
