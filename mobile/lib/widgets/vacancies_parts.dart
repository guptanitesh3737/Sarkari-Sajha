import 'package:material_ui/material_ui.dart';

import '../models/vacancy.dart';
import '../services/api.dart';
import '../services/auth.dart';
import '../theme.dart';
import '../utils/dates.dart';
import 'common.dart';
import 'report_card.dart';
import 'sign_in_gate.dart';

/// Shared pieces for the redesigned Vacancies list and detail screens:
/// the calendar-page "days left" badge, traffic-light tones, fact chips and
/// the saved-vacancies store behind the bookmark buttons.

/// Whole days until the deadline (negative once passed), or null when there is no date.
int? daysLeftOf(Vacancy v) {
  final d = v.deadline;
  return d == null ? null : daysUntil(d);
}

/// Traffic-light colours for a deadline: (strong for text/bands, soft for fills, bright for rings).
class DeadlineTone {
  const DeadlineTone(this.strong, this.soft, this.bright);
  final Color strong;
  final Color soft;
  final Color bright;

  static const good = DeadlineTone(Color(0xFF027A48), Color(0xFFECFDF3), rcGood);
  static const ok = DeadlineTone(Brand.amber, Color(0xFFFFF4DE), rcOk);
  static const low = DeadlineTone(Brand.red, Color(0xFFFEF0EE), rcLow);
  static const none = DeadlineTone(Brand.grey, Brand.greyBg, rcLeft);

  /// Green: plenty of time. Amber: this week. Red: 3 days or less. Grey: closed / no date.
  static DeadlineTone of(Vacancy v) {
    if (v.statusOn() == DeadlineStatus.closed) return none;
    final left = daysLeftOf(v);
    if (left == null) return none;
    if (left <= 3) return low;
    if (left <= closingSoonDays) return ok;
    return good;
  }
}

/// Plain words for the deadline, e.g. "Closes in 3 days", "Last day today".
String closesInWords(Vacancy v) {
  final left = daysLeftOf(v);
  if (v.statusOn() == DeadlineStatus.closed) {
    return v.deadline == null ? 'Closed' : 'Closed on ${formatDay(v.deadline, withYear: true)}';
  }
  if (left == null) return 'Last date not announced yet';
  if (left == 0) return 'Last day is today';
  if (left == 1) return 'Closes tomorrow';
  return 'Closes in $left days';
}

/// "Non-Gazetted First Class (Level 5)" -> "Level 5" when a level number exists.
String shortLevel(String level, {int max = 22}) {
  final m = RegExp(r'Level\s*\d+', caseSensitive: false).firstMatch(level);
  if (m != null) return m.group(0)!;
  return level.length > max ? '${level.substring(0, max - 1).trim()}…' : level;
}

/// A small tear-off calendar page: coloured band with the closing date on top,
/// the number of days left big in the middle.
class DaysLeftBadge extends StatelessWidget {
  const DaysLeftBadge(this.v, {super.key, this.width = 66});
  final Vacancy v;
  final double width;

  @override
  Widget build(BuildContext context) {
    final tone = DeadlineTone.of(v);
    final closed = v.statusOn() == DeadlineStatus.closed;
    final left = daysLeftOf(v);
    final d = v.deadline;
    final String big;
    final String small;
    if (closed) {
      big = '✕';
      small = 'Closed';
    } else if (left == null) {
      big = '?';
      small = 'No date';
    } else if (left == 0) {
      big = 'Today';
      small = 'last day';
    } else {
      big = left > 99 ? '99+' : '$left';
      small = left == 1 ? 'day left' : 'days left';
    }
    final band = d == null ? 'DATE' : '${_months[d.month - 1]} ${d.day}';

    return Semantics(
      label: closesInWords(v),
      excludeSemantics: true,
      child: SizedBox(
        width: width,
        child: Stack(clipBehavior: Clip.none, children: [
          Container(
            margin: const EdgeInsets.only(top: 4),
            decoration: BoxDecoration(
              color: tone.soft,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: tone.strong, width: 1.6),
              boxShadow: [BoxShadow(color: tone.strong.withValues(alpha: 0.9), offset: const Offset(2, 3))],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Container(
                  width: double.infinity,
                  color: tone.strong,
                  padding: const EdgeInsets.fromLTRB(4, 6, 4, 3),
                  alignment: Alignment.center,
                  child: Text(band,
                      maxLines: 1,
                      style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 0.6)),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(4, 5, 4, 6),
                  child: Column(children: [
                    SizedBox(
                      height: 28,
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(big, style: rcBig(28, color: tone.strong)),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(small,
                        maxLines: 1,
                        overflow: TextOverflow.fade,
                        softWrap: false,
                        style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: tone.strong)),
                  ]),
                ),
              ]),
            ),
          ),
          // Two binder rings on top of the calendar page.
          for (final x in [0.28, 0.72])
            Positioned(
              top: 0,
              left: width * x - 3,
              child: Container(
                width: 6,
                height: 10,
                decoration: BoxDecoration(color: Brand.ink, borderRadius: BorderRadius.circular(3)),
              ),
            ),
        ]),
      ),
    );
  }

  static const _months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
}

/// Small pastel pill with an icon: "5 seats", "Level 5", "Bachelor's".
class FactChip extends StatelessWidget {
  const FactChip(this.icon, this.text, {super.key, this.bg = Brand.sky50, this.fg = Brand.ink});
  final IconData icon;
  final String text;
  final Color bg;
  final Color fg;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.fromLTRB(8, 5, 10, 5),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 15, color: fg),
          const SizedBox(width: 5),
          Flexible(
            child: Text(text,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: fg)),
          ),
        ]),
      );
}

/// The signed-in user's saved (bookmarked) vacancies, shared by the list and detail screens.
class SavedVacancies extends ChangeNotifier {
  SavedVacancies._() {
    AuthService.instance.addListener(_onAuth);
  }
  static final SavedVacancies instance = SavedVacancies._();

  final Map<String, String> _appIdByVacancy = {};
  final Set<String> _busy = {};
  String? _loadedFor;
  Future<void>? _loading;

  bool isSaved(String vacancyId) => _appIdByVacancy.containsKey(vacancyId);
  bool isBusy(String vacancyId) => _busy.contains(vacancyId);

  void _onAuth() {
    final uid = AuthService.instance.user?.uid;
    if (uid == _loadedFor) return;
    _appIdByVacancy.clear();
    _loadedFor = null;
    notifyListeners();
    if (uid != null) load();
  }

  /// Loads the saved list once per signed-in user (quietly does nothing when signed out).
  Future<void> load({bool force = false}) {
    final uid = AuthService.instance.user?.uid;
    if (uid == null) return Future.value();
    if (!force && _loadedFor == uid) return Future.value();
    return _loading ??= () async {
      try {
        final apps = await Api.instance.applications();
        _appIdByVacancy
          ..clear()
          ..addEntries(apps.where((a) => a.vacancyId.isNotEmpty).map((a) => MapEntry(a.vacancyId, a.id)));
        _loadedFor = uid;
        notifyListeners();
      } catch (_) {
        // Saved marks are a nicety; the list still works without them.
      } finally {
        _loading = null;
      }
    }();
  }

  /// Saves or un-saves [v]; asks the user to sign in first when needed.
  Future<void> toggle(BuildContext context, Vacancy v) async {
    if (!await ensureSignedIn(context)) return;
    await load();
    if (_busy.contains(v.id)) return;
    final was = isSaved(v.id);
    _busy.add(v.id);
    notifyListeners();
    try {
      if (was) {
        await Api.instance.deleteApplication(_appIdByVacancy[v.id]!);
        _appIdByVacancy.remove(v.id);
      } else {
        final app = await Api.instance.saveApplication(v.id);
        _appIdByVacancy[v.id] = app.id.isEmpty ? v.id : app.id;
      }
      Api.instance.trackSave(v.id, saved: !was);
      if (context.mounted) showSnack(context, was ? 'Removed from saved' : 'Saved. Find it on your dashboard.');
    } catch (e) {
      if (context.mounted) showSnack(context, 'Could not ${was ? 'remove' : 'save'}: $e');
    } finally {
      _busy.remove(v.id);
      notifyListeners();
    }
  }
}

/// Bookmark button that follows [SavedVacancies]. 44px touch target.
class SaveVacancyButton extends StatelessWidget {
  const SaveVacancyButton(this.v, {super.key, this.compact = false});
  final Vacancy v;

  /// Icon-only (app bar) instead of icon + word.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final store = SavedVacancies.instance;
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final saved = store.isSaved(v.id);
        final busy = store.isBusy(v.id);
        final icon = Icon(saved ? Icons.bookmark_rounded : Icons.bookmark_border_rounded,
            color: saved ? rcOrange : Brand.ink, size: compact ? 24 : 20);
        if (compact) {
          return IconButton(
            tooltip: saved ? 'Remove from saved' : 'Save vacancy',
            onPressed: busy ? null : () => store.toggle(context, v),
            icon: icon,
          );
        }
        return TextButton.icon(
          onPressed: busy ? null : () => store.toggle(context, v),
          style: TextButton.styleFrom(
            minimumSize: const Size(44, 44),
            padding: const EdgeInsets.symmetric(horizontal: 10),
            foregroundColor: saved ? const Color(0xFFC2410C) : Brand.ink,
          ),
          icon: icon,
          label: Text(saved ? 'Saved' : 'Save', style: const TextStyle(fontWeight: FontWeight.w700)),
        );
      },
    );
  }
}
