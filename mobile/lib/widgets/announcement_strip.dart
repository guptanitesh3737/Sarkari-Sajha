import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../i18n.dart';
import '../models/announcement.dart';
import '../services/api.dart';
import '../theme.dart';
import 'common.dart';

/// Loads live announcements once per app run and remembers dismissals (per id) on the device.
class AnnouncementStore extends ChangeNotifier {
  AnnouncementStore._();
  static final AnnouncementStore instance = AnnouncementStore._();

  static const _kDismissed = 'ann.dismissed';
  List<Announcement> _all = const [];
  Set<String> _dismissed = {};
  Future<void>? _loading;
  DateTime? _loadedAt;

  /// The one strip to show: the website shows the first published, in-date, popup-enabled notice.
  Announcement? get current {
    for (final a in _all) {
      if (a.popupEnabled && a.title.isNotEmpty && !_dismissed.contains(a.id)) return a;
    }
    return null;
  }

  Future<void> ensureLoaded() {
    final fresh = _loadedAt != null && DateTime.now().difference(_loadedAt!) < const Duration(minutes: 10);
    if (fresh) return Future.value();
    return _loading ??= _load().whenComplete(() => _loading = null);
  }

  Future<void> _load() async {
    try {
      final p = await SharedPreferences.getInstance();
      _dismissed = (p.getStringList(_kDismissed) ?? const []).toSet();
      // Saved copy first (if any), then the server's.
      await for (final list in Api.instance.watchAnnouncements()) {
        _all = list;
        notifyListeners();
      }
      _loadedAt = DateTime.now();
    } catch (_) {
      // No strip when offline.
    }
  }

  Future<void> dismiss(String id) async {
    _dismissed.add(id);
    notifyListeners();
    final p = await SharedPreferences.getInstance();
    // Keep the list short: only ids that are still live matter.
    final live = {for (final a in _all) a.id};
    await p.setStringList(_kDismissed, _dismissed.where(live.contains).toList());
  }
}

/// The website's slim, dismissible one-line announcement strip; "Read more" expands it in place.
class AnnouncementStrip extends StatefulWidget {
  const AnnouncementStrip({super.key, this.padding = const EdgeInsets.fromLTRB(16, 10, 16, 0)});
  final EdgeInsets padding;

  @override
  State<AnnouncementStrip> createState() => _AnnouncementStripState();
}

class _AnnouncementStripState extends State<AnnouncementStrip> {
  bool _expanded = false;

  @override
  void initState() {
    super.initState();
    AnnouncementStore.instance.ensureLoaded();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: AnnouncementStore.instance,
        builder: (context, _) {
          final a = AnnouncementStore.instance.current;
          return AnimatedSize(
            duration: const Duration(milliseconds: 220),
            curve: Curves.easeOut,
            alignment: Alignment.topCenter,
            child: a == null ? const SizedBox(width: double.infinity) : Padding(padding: widget.padding, child: _strip(a)),
          );
        },
      );

  Widget _strip(Announcement a) {
    final dot = switch (a.priority) {
      'urgent' => const Color(0xFFF43F5E),
      'high' => const Color(0xFFF59E0B),
      _ => const Color(0xFF10B981),
    };
    final details = a.details;
    final hasMore = details != null || a.ctaUrl != null;
    return Semantics(
      container: true,
      label: tr('Announcement', 'सूचना'),
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.9),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0x0D000000)),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: hasMore ? () => setState(() => _expanded = !_expanded) : null,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(14, 4, 4, 4),
              child: Row(children: [
                SizedBox(
                  width: 18,
                  height: 18,
                  child: Stack(clipBehavior: Clip.none, children: [
                    const Icon(LucideIcons.megaphone, size: 16, color: Brand.inkSoft),
                    Positioned(
                      right: -1,
                      top: -1,
                      child: Container(width: 6, height: 6, decoration: BoxDecoration(color: dot, shape: BoxShape.circle)),
                    ),
                  ]),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(a.title,
                      maxLines: _expanded ? 3 : 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w500, color: Brand.ink)),
                ),
                if (hasMore)
                  TextButton(
                    style: TextButton.styleFrom(
                      foregroundColor: Brand.inkSoft,
                      minimumSize: const Size(0, 36),
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
                    ),
                    onPressed: () => setState(() => _expanded = !_expanded),
                    child: Text(_expanded ? tr('Less', 'कम') : tr('Read more', 'थप पढ्नुहोस्')),
                  ),
                IconButton(
                  tooltip: tr('Dismiss announcement', 'सूचना बन्द गर्नुहोस्'),
                  visualDensity: VisualDensity.compact,
                  iconSize: 16,
                  color: Brand.inkSoft,
                  onPressed: () => AnnouncementStore.instance.dismiss(a.id),
                  icon: const Icon(LucideIcons.x),
                ),
              ]),
            ),
          ),
          if (_expanded)
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 0, 14, 12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                if (details != null)
                  Text(details, style: const TextStyle(fontSize: 13, height: 1.5, color: Brand.inkSoft)),
                if (a.ctaUrl != null) ...[
                  const SizedBox(height: 10),
                  Material(
                    color: Brand.ink,
                    shape: const StadiumBorder(),
                    child: InkWell(
                      customBorder: const StadiumBorder(),
                      onTap: () => openUrl(context, a.ctaUrl),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                        child: Row(mainAxisSize: MainAxisSize.min, children: [
                          Text(a.ctaText ?? tr('View notice', 'सूचना हेर्नुहोस्'),
                              style: const TextStyle(color: Colors.white, fontSize: 12.5, fontWeight: FontWeight.w600)),
                          const SizedBox(width: 6),
                          const Icon(LucideIcons.externalLink, size: 14, color: Colors.white),
                        ]),
                      ),
                    ),
                  ),
                ],
              ]),
            ),
        ]),
      ),
    );
  }
}
