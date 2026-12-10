import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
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

/// Traffic-light colours for a deadline, from the website's TONE_COLOR:
/// (strong for text, soft for fills, bright for bars and rings).
class DeadlineTone {
  const DeadlineTone(this.strong, this.soft, this.bright);
  final Color strong;
  final Color soft;
  final Color bright;

  static const good = DeadlineTone(Color(0xFF0A7A3B), Color(0xFFDFF1E1), Color(0xFF12A150));
  static const ok = DeadlineTone(Color(0xFFB45309), Color(0xFFFDF0D5), Color(0xFFE8920C));
  static const low = DeadlineTone(Color(0xFFC0262D), Color(0xFFFDE3E1), Color(0xFFE0453A));
  static const none = DeadlineTone(Color(0xFF667085), Color(0xFFEEF2F6), Color(0xFF98A2B3));

  /// Green: plenty of time. Amber: this week. Red: 3 days or less. Grey: closed.
  static DeadlineTone of(Vacancy v) {
    if (v.statusOn() == DeadlineStatus.closed) return none;
    final left = daysLeftOf(v);
    if (left == null) return good;
    if (left <= 3) return low;
    if (left <= closingSoonDays) return ok;
    return good;
  }
}

/// Plain words for the deadline, e.g. "Closes in 3 days", "Last day is today".
String closesInWords(Vacancy v) {
  final left = daysLeftOf(v);
  if (v.statusOn() == DeadlineStatus.closed) {
    return v.deadline == null ? tr('Closed', 'बन्द') : tr('Closed on ${formatDay(v.deadline, withYear: true)}', '${formatDay(v.deadline, withYear: true)} मा बन्द भयो');
  }
  if (left == null) return tr('Last date not announced yet', 'अन्तिम मिति अझै घोषणा भएको छैन');
  if (left == 0) return tr('Last day is today', 'आज अन्तिम दिन हो');
  if (left == 1) return tr('Closes tomorrow', 'भोलि बन्द हुन्छ');
  return tr('Closes in $left days', '${trNum(left)} दिनमा बन्द हुन्छ');
}

/// The website card's one handwritten line: "Last date 4 Sep", "Closed on 15 Sep".
String deadlineLine(Vacancy v) {
  final left = daysLeftOf(v);
  if (v.statusOn() == DeadlineStatus.closed) return v.deadline == null ? tr('Closed', 'बन्द') : tr('Closed on ${formatDay(v.deadline)}', '${formatDay(v.deadline)} मा बन्द भयो');
  if (left == null) return tr('Open until seats are filled', 'पद नभरिएसम्म खुला');
  if (left == 0) return tr('Today is the last day!', 'आज अन्तिम दिन हो!');
  if (left == 1) return tr('Closes tomorrow', 'भोलि बन्द हुन्छ');
  return tr('Last date ${formatDay(v.deadline)}', 'अन्तिम मिति ${formatDay(v.deadline)}');
}

/// "Non-Gazetted First Class (Level 5)" -> "Level 5"; officer / assistant otherwise.
String shortLevel(String level, {int max = 22}) {
  final m = RegExp(r'Level\s*(\d+)', caseSensitive: false).firstMatch(level);
  if (m != null) return 'Level ${m.group(1)}';
  final l = level.toLowerCase();
  if (RegExp(r'officer|gazetted class iii|adhikrit').hasMatch(l) && !RegExp(r'non-?gazetted').hasMatch(l)) return 'Officer';
  if (RegExp(r'non-?gazetted').hasMatch(l)) return 'Assistant';
  if (l.contains('teacher')) return 'Teacher';
  return level.length > max ? '${level.substring(0, max - 1).trim()}…' : level;
}

/// Plain names for qualification levels ("+2 pass", "Bachelor's degree").
String qualShort(String? q) {
  if (q == null || q.trim().isEmpty) return 'See notice';
  final l = q.toLowerCase();
  if (l.contains('see') || l.contains('slc')) return 'SEE pass';
  if (l.contains('+2') || l.contains('high school') || l.contains('intermediate')) return '+2 pass';
  if (l.contains('master')) return "Master's degree";
  if (l.contains('bachelor')) return "Bachelor's degree";
  if (l.contains('phil') || l.contains('phd')) return 'MPhil / PhD';
  return q.length > 22 ? '${q.substring(0, 21).trim()}…' : q;
}

/// "... (NPR 32,902 + allowances)" -> "Rs 32,902"; null when no amount is found.
String? salaryShort(String? salary) {
  if (salary == null) return null;
  final m = RegExp(r'(?:NPR|Rs\.?|रु)\s*([\d,]{4,})', caseSensitive: false).firstMatch(salary);
  return m == null ? null : 'Rs ${m.group(1)}';
}

/// The website's tear-off calendar page (`.vc-cal`): white page with an ink outline and
/// hard shadow, a coloured top band with two binder holes, and a big day count.
class DaysLeftBadge extends StatelessWidget {
  const DaysLeftBadge(this.v, {super.key, this.large = false});
  final Vacancy v;
  final bool large;

  @override
  Widget build(BuildContext context) {
    final tone = DeadlineTone.of(v);
    final closed = v.statusOn() == DeadlineStatus.closed;
    final left = daysLeftOf(v);
    final String big;
    final String small;
    if (closed) {
      big = '✕';
      small = tr('Closed', 'बन्द');
    } else if (left == null) {
      big = '∞';
      small = tr('No deadline', 'मिति छैन');
    } else if (left == 0) {
      big = '!';
      small = tr('Last day', 'अन्तिम दिन');
    } else {
      big = left > 999 ? '999+' : '$left';
      small = tr(left == 1 ? 'day left' : 'days left', 'दिन बाँकी');
    }
    final w = large ? 112.0 : 74.0;
    final band = large ? 28.0 : 20.0;
    final hole = large ? 10.0 : 7.0;
    final inset = large ? 22.0 : 14.0;

    return Semantics(
      label: closesInWords(v),
      excludeSemantics: true,
      child: Transform.rotate(
        angle: closed ? -0.035 : 0.035,
        child: Container(
          width: w,
          margin: EdgeInsets.only(right: large ? 4 : 3, bottom: large ? 4 : 3),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(large ? 18 : 14),
            border: Border.all(color: Brand.ink, width: 2),
            boxShadow: [BoxShadow(color: Brand.ink, offset: Offset(large ? 4 : 3, large ? 4 : 3))],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(large ? 16 : 12),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Container(
                height: band,
                color: tone.bright,
                child: Stack(children: [
                  for (final left in [true, false])
                    Positioned(
                      top: large ? 8 : 5,
                      left: left ? inset : null,
                      right: left ? null : inset,
                      child: Container(
                        width: hole,
                        height: hole,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          shape: BoxShape.circle,
                          border: Border.all(color: Brand.ink, width: 1.5),
                        ),
                      ),
                    ),
                ]),
              ),
              Padding(
                padding: EdgeInsets.only(top: large ? 8 : 6, left: 4, right: 4),
                child: SizedBox(
                  height: large ? 50 : 30,
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(big, style: rcBig(large ? 50 : 30, color: closed ? Brand.ink : tone.strong)),
                  ),
                ),
              ),
              Padding(
                padding: EdgeInsets.fromLTRB(4, 3, 4, large ? 10 : 7),
                child: Text(small,
                    maxLines: 1,
                    textAlign: TextAlign.center,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: large ? 13 : 11, height: 1.15, fontWeight: FontWeight.w600, color: Brand.inkSoft)),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Pastel icon chip (`.vc-chip`): coloured Lucide icon + short words.
class FactChip extends StatelessWidget {
  const FactChip(this.icon, this.text, {super.key, this.bg = const Color(0xFFEEF2F6), this.iconColor = const Color(0xFF475467)});
  final IconData icon;
  final String text;
  final Color bg;
  final Color iconColor;

  @override
  Widget build(BuildContext context) => Container(
        constraints: const BoxConstraints(minHeight: 32),
        padding: const EdgeInsets.fromLTRB(8, 4, 11, 4),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 16, color: iconColor),
          const SizedBox(width: 6),
          Flexible(
            child: Text(text,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF1D2939))),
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
      if (context.mounted) showSnack(context, was ? tr('Removed from saved', 'सुरक्षितबाट हटाइयो') : tr('Saved. Find it in My jobs.', 'सुरक्षित भयो। मेरा जागिरमा हेर्नुहोस्।'));
    } catch (e) {
      if (context.mounted) showSnack(context, '${tr('Could not ${was ? 'remove' : 'save'}', 'सकिएन')}: $e');
    } finally {
      _busy.remove(v.id);
      notifyListeners();
    }
  }
}

/// Bookmark button that follows [SavedVacancies]: a 44px round outline button
/// (orange when saved), or icon + word when [compact] is false and [round] is false.
class SaveVacancyButton extends StatelessWidget {
  const SaveVacancyButton(this.v, {super.key, this.compact = false, this.round = true});
  final Vacancy v;

  /// Icon-only (app bar) instead of icon + word.
  final bool compact;

  /// Website card style: round outlined button.
  final bool round;

  @override
  Widget build(BuildContext context) {
    final store = SavedVacancies.instance;
    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        final saved = store.isSaved(v.id);
        final busy = store.isBusy(v.id);
        final onTap = busy ? null : () => store.toggle(context, v);
        if (compact || round) {
          return Semantics(
            selected: saved,
            child: Tooltip(
              message: saved ? tr('Remove from saved', 'सुरक्षितबाट हटाउनुहोस्') : tr('Save vacancy', 'विज्ञापन सुरक्षित गर्नुहोस्'),
              child: Material(
                color: saved ? const Color(0xFFFFF1E6) : Colors.white,
                shape: CircleBorder(side: BorderSide(color: saved ? rcOrange : Brand.slate200, width: 2)),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: onTap,
                  child: SizedBox(
                    width: 44,
                    height: 44,
                    child: Icon(saved ? LucideIcons.bookmarkCheck : LucideIcons.bookmark,
                        size: 18, color: saved ? const Color(0xFFEA580C) : const Color(0xFF475467)),
                  ),
                ),
              ),
            ),
          );
        }
        return OutlinedButton.icon(
          onPressed: onTap,
          style: OutlinedButton.styleFrom(
            minimumSize: const Size(44, 44),
            padding: const EdgeInsets.symmetric(horizontal: 16),
            foregroundColor: saved ? const Color(0xFFC2410C) : Brand.ink,
            backgroundColor: saved ? const Color(0xFFFFF1E6) : Colors.white,
            side: BorderSide(color: saved ? rcOrange : Brand.slate200, width: 2),
          ),
          icon: Icon(saved ? LucideIcons.bookmarkCheck : LucideIcons.bookmark, size: 18),
          label: Text(saved ? tr('Saved', 'सुरक्षित') : tr('Save', 'सुरक्षित गर्नुहोस्'), style: const TextStyle(fontWeight: FontWeight.w600)),
        );
      },
    );
  }
}
