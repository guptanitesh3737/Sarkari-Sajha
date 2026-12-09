import 'package:material_ui/material_ui.dart';

import '../models/vacancy.dart';
import '../services/api.dart';
import '../services/auth.dart';
import '../theme.dart';
import '../utils/dates.dart';
import 'common.dart';
import 'report_card.dart';
import 'sign_in_gate.dart';
import 'app_icons.dart';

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

/// A small, quiet status pill: "5 days left", "Last day", "Closed · 15 Sep".
class DaysLeftBadge extends StatelessWidget {
  const DaysLeftBadge(this.v, {super.key});
  final Vacancy v;

  @override
  Widget build(BuildContext context) {
    final tone = DeadlineTone.of(v);
    final closed = v.statusOn() == DeadlineStatus.closed;
    final left = daysLeftOf(v);
    final d = v.deadline;
    final String text;
    if (closed) {
      text = d == null ? 'Closed' : 'Closed · ${formatDay(d)}';
    } else if (left == null) {
      text = 'No last date yet';
    } else if (left == 0) {
      text = 'Last day today';
    } else {
      text = left == 1 ? '1 day left' : '$left days left';
    }
    return Semantics(
      label: closesInWords(v),
      excludeSemantics: true,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(color: tone.soft, borderRadius: BorderRadius.circular(99)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Container(width: 6, height: 6, decoration: BoxDecoration(color: tone.bright, shape: BoxShape.circle)),
          const SizedBox(width: 6),
          Text(text, maxLines: 1, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: tone.strong)),
        ]),
      ),
    );
  }
}

/// Plain grey icon + text, for one line of facts under a title.
class MetaText extends StatelessWidget {
  const MetaText(this.icon, this.text, {super.key});
  final Glyph icon;
  final String text;

  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        AppIcon(icon, size: 14, color: Brand.inkSoft),
        const SizedBox(width: 5),
        Flexible(
          child: Text(text, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, color: Brand.inkSoft)),
        ),
      ]);
}

/// Small neutral pill with an icon: "5 seats", "Level 5", "Bachelor's".
class FactChip extends StatelessWidget {
  const FactChip(this.icon, this.text, {super.key, this.bg = Brand.greyBg, this.fg = Brand.ink});
  final Glyph icon;
  final String text;
  final Color bg;
  final Color fg;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.fromLTRB(8, 5, 10, 5),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          AppIcon(icon, size: 15, color: fg),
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
        final icon = AppIcon(saved ? Glyph.bookmarked : Glyph.bookmark,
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
