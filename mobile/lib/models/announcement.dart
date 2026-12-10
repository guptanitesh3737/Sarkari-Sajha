import 'json.dart';

/// A site-wide notice from the admin panel (`announcements`, served by `GET /api/announcements`).
class Announcement {
  Announcement({
    required this.id,
    required this.title,
    this.shortDescription,
    this.fullContent,
    this.priority = 'normal',
    this.ctaText,
    this.ctaUrl,
    this.popupEnabled = false,
  });

  final String id;
  final String title;
  final String? shortDescription;
  final String? fullContent;

  /// low | normal | high | urgent
  final String priority;
  final String? ctaText;
  final String? ctaUrl;

  /// Shown as the strip at the top (the website's `popup_enabled`).
  final bool popupEnabled;

  /// The longer text, when it adds something to the one-line title.
  String? get details {
    final full = fullContent;
    if (full != null && full != shortDescription) return full;
    return shortDescription;
  }

  factory Announcement.fromJson(Json j) => Announcement(
        id: str(j['id']) ?? '',
        title: str(j['title']) ?? '',
        shortDescription: str(j['short_description']),
        fullContent: str(j['full_content']),
        priority: str(j['priority']) ?? 'normal',
        ctaText: str(j['CTA_text']),
        ctaUrl: str(j['CTA_url']),
        popupEnabled: j['popup_enabled'] == true,
      );
}
