import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../i18n.dart';
import '../theme.dart';
import '../utils/dates.dart';
import 'floating_art.dart';

/// Coloured pill for a vacancy's deadline status.
class StatusChip extends StatelessWidget {
  const StatusChip(this.status, {super.key});
  final DeadlineStatus status;

  @override
  Widget build(BuildContext context) {
    final (fg, bg) = switch (status) {
      DeadlineStatus.open => (const Color(0xFF027A48), Brand.greenBg),
      DeadlineStatus.closingSoon => (Brand.amber, Brand.amberBg),
      DeadlineStatus.closed => (Brand.red, Brand.redBg),
      DeadlineStatus.unknown => (Brand.grey, Brand.greyBg),
    };
    return Pill(statusLabel(status), fg: fg, bg: bg);
  }
}

class Pill extends StatelessWidget {
  const Pill(this.text, {super.key, this.fg = Brand.ink, this.bg = Brand.sky100, this.icon});
  final String text;
  final Color fg;
  final Color bg;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        if (icon != null) ...[Icon(icon, size: 13, color: fg), const SizedBox(width: 4)],
        Flexible(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(color: fg, fontSize: 12, fontWeight: FontWeight.w600),
          ),
        ),
      ]),
    );
  }
}

/// Grey placeholder block with a gentle pulse.
class SkeletonBox extends StatefulWidget {
  const SkeletonBox({super.key, this.width, this.height = 14, this.radius = 12});
  final double? width;
  final double height;
  final double radius;

  @override
  State<SkeletonBox> createState() => _SkeletonBoxState();
}

class _SkeletonBoxState extends State<SkeletonBox> with SingleTickerProviderStateMixin {
  late final AnimationController _c =
      AnimationController(vsync: this, duration: const Duration(milliseconds: 900))..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: Tween(begin: 0.45, end: 1.0).animate(_c),
      child: Container(
        width: widget.width,
        height: widget.height,
        decoration: BoxDecoration(color: Brand.sky100, borderRadius: BorderRadius.circular(widget.radius)),
      ),
    );
  }
}

/// A list of card-shaped skeletons.
class SkeletonList extends StatelessWidget {
  const SkeletonList({super.key, this.count = 5});
  final int count;

  @override
  Widget build(BuildContext context) {
    return ListView.separated(
      physics: const NeverScrollableScrollPhysics(),
      padding: const EdgeInsets.all(16),
      itemCount: count,
      separatorBuilder: (_, _) => const SizedBox(height: 12),
      itemBuilder: (_, _) => const Card(
        child: Padding(
          padding: EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            SkeletonBox(width: 90, height: 20, radius: 999),
            SizedBox(height: 12),
            SkeletonBox(height: 16),
            SizedBox(height: 8),
            SkeletonBox(width: 180),
            SizedBox(height: 14),
            Row(children: [
              SkeletonBox(width: 60),
              SizedBox(width: 12),
              SkeletonBox(width: 90),
            ]),
          ]),
        ),
      ),
    );
  }
}

class MessageView extends StatelessWidget {
  const MessageView({
    super.key,
    required this.icon,
    required this.title,
    this.message,
    this.actionLabel,
    this.onAction,
    this.illustration,
    this.character,
  });
  final IconData icon;

  /// Optional character art from assets/illustrations (e.g. 'book').
  final String? illustration;

  /// Optional character pose from assets/characters (e.g. 'search'); takes
  /// precedence over [illustration], which is shown if the pose image is missing.
  final String? character;
  final String title;
  final String? message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 40),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (character != null)
            CharacterArt(pose: character!, size: 140, fallback: _fallback())
          else
            FloatingArt(child: _fallback()),
          const SizedBox(height: 16),
          Text(title,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: Brand.ink)),
          if (message != null) ...[
            const SizedBox(height: 6),
            Text(message!, textAlign: TextAlign.center, style: const TextStyle(color: Brand.inkSoft, height: 1.4)),
          ],
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: 20),
            FilledButton(onPressed: onAction, child: Text(actionLabel!)),
          ],
        ]),
      ),
    );
  }

  Widget _fallback() => illustration != null
      ? Image.asset('assets/illustrations/$illustration.png', width: 150, height: 150)
      : Container(
          width: 64,
          height: 64,
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20), boxShadow: Brand.softShadow),
          child: Icon(icon, color: Brand.ink, size: 28),
        );
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.error, required this.onRetry});
  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => MessageView(
        icon: LucideIcons.cloudOff,
        title: tr('Could not load', 'लोड भएन'),
        message: error.toString(),
        actionLabel: tr('Try again', 'फेरि प्रयास गर्नुहोस्'),
        onAction: onRetry,
      );
}

/// White rounded section with an optional title.
class SectionCard extends StatelessWidget {
  const SectionCard({super.key, this.title, this.icon, required this.child, this.padding});
  final String? title;
  final IconData? icon;
  final Widget child;
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: padding ?? const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (title != null) ...[
            Row(children: [
              if (icon != null) ...[Icon(icon, size: 18, color: Brand.sky500), const SizedBox(width: 8)],
              Expanded(
                child: Text(title!,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Brand.ink)),
              ),
            ]),
            const SizedBox(height: 12),
          ],
          child,
        ]),
      ),
    );
  }
}

class BulletList extends StatelessWidget {
  const BulletList(this.items, {super.key});
  final List<String> items;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final t in items)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(
                margin: const EdgeInsets.only(top: 7, right: 10),
                width: 6,
                height: 6,
                decoration: const BoxDecoration(color: Brand.sky400, shape: BoxShape.circle),
              ),
              Expanded(child: Text(t, style: const TextStyle(height: 1.45, color: Brand.ink))),
            ]),
          ),
      ],
    );
  }
}

/// Opens [url] in the browser, with a snackbar on failure.
Future<void> openUrl(BuildContext context, String? url) async {
  final messenger = ScaffoldMessenger.of(context);
  final uri = url == null ? null : Uri.tryParse(url);
  if (uri == null || !(uri.isScheme('http') || uri.isScheme('https'))) {
    messenger.showSnackBar(SnackBar(content: Text(tr('No link available for this item.', 'यसको लिङ्क उपलब्ध छैन।'))));
    return;
  }
  final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
  if (!ok) messenger.showSnackBar(SnackBar(content: Text(tr('Could not open the link.', 'लिङ्क खुलेन।'))));
}

void showSnack(BuildContext context, String text) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));
}
