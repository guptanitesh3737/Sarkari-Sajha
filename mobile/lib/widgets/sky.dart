import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../screens/notifications_screen.dart';
import '../services/auth.dart';
import '../services/notification_store.dart';
import '../theme.dart';

/// Page chrome copied from the website: the soft sky canvas (`.sky-canvas`),
/// the floating white header bar, page titles with a highlighter word,
/// back pills, ink pill buttons and the hard-shadow "pop" outline.

/// `.sky-canvas`: sky blue at the top fading into the near-white page.
class SkyBackground extends StatelessWidget {
  const SkyBackground({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: const BoxDecoration(color: Brand.canvas),
        child: Stack(children: [
          const Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: 900,
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Color(0xFFBFE3FB), Color(0xFFD9EFFD), Color(0xFFF3F9FE), Brand.canvas],
                  stops: [0, 0.33, 0.66, 1],
                ),
              ),
            ),
          ),
          // Soft white glow, top left (the first radial-gradient of .sky-canvas).
          const Positioned(
            top: -160,
            left: -120,
            width: 520,
            height: 380,
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(colors: [Color(0xCCFFFFFF), Color(0x00FFFFFF)]),
              ),
            ),
          ),
          Positioned.fill(child: child),
        ]),
      );
}

/// Soft lift used by the floating bars.
const floatShadow = [
  BoxShadow(color: Color(0x0A0B1220), blurRadius: 2, offset: Offset(0, 1)),
  BoxShadow(color: Color(0x290B1220), blurRadius: 36, spreadRadius: -14, offset: Offset(0, 14)),
];

/// The website header: a floating rounded white bar with the logo and actions.
class TopBar extends StatelessWidget {
  const TopBar({super.key, this.trailing});
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(12, 8, 12, 4),
        child: Container(
          height: 60,
          padding: const EdgeInsets.fromLTRB(16, 0, 8, 0),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(30), boxShadow: floatShadow),
          child: Row(children: [
            Image.asset('assets/logo.png', width: 28, height: 28),
            const SizedBox(width: 8),
            Expanded(
              child: Text('SarkariSajha',
                  maxLines: 1, overflow: TextOverflow.ellipsis, style: Fonts.display(21, weight: FontWeight.w700, spacing: -0.6)),
            ),
            const NotificationBell(),
            ?trailing,
          ]),
        ),
      );
}

/// Header bell with the unread count (website Header → notification center).
/// Hidden when signed out.
class NotificationBell extends StatefulWidget {
  const NotificationBell({super.key});

  @override
  State<NotificationBell> createState() => _NotificationBellState();
}

class _NotificationBellState extends State<NotificationBell> {
  @override
  void initState() {
    super.initState();
    NotificationStore.instance.ensureLoaded();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: Listenable.merge([AuthService.instance, NotificationStore.instance]),
        builder: (context, _) {
          if (!AuthService.instance.isSignedIn) return const SizedBox.shrink();
          final n = NotificationStore.instance.unread;
          return Padding(
            padding: const EdgeInsets.only(right: 6),
            child: Semantics(
              button: true,
              label: n > 0 ? tr('Notifications, $n unread', 'सूचना, $n नपढिएका') : tr('Notifications', 'सूचना'),
              excludeSemantics: true,
              child: InkResponse(
                radius: 26,
                onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NotificationsScreen())),
                child: SizedBox(
                  width: 44,
                  height: 44,
                  child: Stack(clipBehavior: Clip.none, alignment: Alignment.center, children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: const BoxDecoration(color: Brand.sky50, shape: BoxShape.circle),
                      child: const Icon(LucideIcons.bell, size: 20, color: Brand.ink),
                    ),
                    if (n > 0)
                      Positioned(
                        top: -2,
                        right: -2,
                        child: Container(
                          constraints: const BoxConstraints(minWidth: 20),
                          height: 20,
                          padding: const EdgeInsets.symmetric(horizontal: 5),
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: const Color(0xFFE11D48),
                            borderRadius: BorderRadius.circular(99),
                            border: Border.all(color: Colors.white, width: 2),
                          ),
                          child: Text(n > 9 ? '9+' : trNum(n),
                              style: const TextStyle(fontSize: 10.5, height: 1, fontWeight: FontWeight.w800, color: Colors.white)),
                        ),
                      ),
                  ]),
                ),
              ),
            ),
          );
        },
      );
}

/// Header action: "Sign in" ink pill when signed out, the user's initial when signed in.
class AccountButton extends StatelessWidget {
  const AccountButton({super.key, required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: AuthService.instance,
        builder: (context, _) {
          final u = AuthService.instance.user;
          if (u == null) return InkPill(label: tr('Sign in', 'साइन इन'), onTap: onTap, height: 44);
          final name = (u.displayName?.trim().isNotEmpty ?? false) ? u.displayName!.trim() : u.email;
          return Semantics(
            button: true,
            label: tr('Your profile', 'तपाईंको प्रोफाइल'),
            child: InkResponse(
              onTap: onTap,
              radius: 26,
              child: Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: const BoxDecoration(color: Brand.sky200, shape: BoxShape.circle),
                child: Text(name.isEmpty ? '?' : name.characters.first.toUpperCase(), style: Fonts.display(18)),
              ),
            ),
          );
        },
      );
}

/// Big page title in the display face with one word on a highlighter band (`.marker`).
class PageTitle extends StatelessWidget {
  const PageTitle({super.key, required this.lead, this.mark, this.sub, this.size = 34});
  final String lead;
  final String? mark;
  final String? sub;
  final double size;

  @override
  Widget build(BuildContext context) {
    final base = Fonts.display(size, weight: FontWeight.w600, height: 1.08);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text.rich(TextSpan(children: [
        TextSpan(text: lead),
        if (mark != null) ...[
          const TextSpan(text: ' '),
          TextSpan(text: ' $mark ', style: base.copyWith(background: Paint()..color = const Color(0xFFBFE1F8))),
        ],
      ]), style: base),
      if (sub != null) ...[
        const SizedBox(height: 10),
        Text(sub!, style: const TextStyle(fontSize: 15, height: 1.5, color: Brand.inkSoft)),
      ],
    ]);
  }
}

/// Ink pill button (`bg-ink text-white rounded-full`), optional trailing arrow.
class InkPill extends StatelessWidget {
  const InkPill({
    super.key,
    required this.label,
    required this.onTap,
    this.icon,
    this.trailing,
    this.height = 48,
    this.color = Brand.ink,
    this.fg = Colors.white,
    this.expand = false,
    this.fontSize = 15,
  });
  final String label;
  final VoidCallback? onTap;
  final IconData? icon;
  final IconData? trailing;
  final double height;
  final Color color;
  final Color fg;
  final bool expand;
  final double fontSize;

  @override
  Widget build(BuildContext context) {
    final off = onTap == null;
    return Semantics(
      button: true,
      enabled: !off,
      child: Material(
        color: off ? Brand.slate200 : color,
        shape: const StadiumBorder(),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Container(
            height: height,
            padding: EdgeInsets.symmetric(horizontal: height >= 48 ? 22 : 16),
            child: Row(
              mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (icon != null) ...[Icon(icon, size: 18, color: off ? Brand.grey : fg), const SizedBox(width: 8)],
                Flexible(
                  child: Text(label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: fontSize, fontWeight: FontWeight.w600, color: off ? Brand.grey : fg)),
                ),
                if (trailing != null) ...[const SizedBox(width: 6), Icon(trailing, size: 17, color: off ? Brand.grey : fg)],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Orange "pop" button with ink outline and hard shadow (`.sy-practise`).
class PopButton extends StatelessWidget {
  const PopButton({super.key, required this.label, required this.onTap, this.icon, this.color = const Color(0xFFF97316), this.fg = Colors.white, this.height = 48, this.expand = false});
  final String label;
  final VoidCallback? onTap;
  final IconData? icon;
  final Color color;
  final Color fg;
  final double height;
  final bool expand;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        child: GestureDetector(
          onTap: onTap,
          child: Container(
            height: height,
            margin: const EdgeInsets.only(right: 3, bottom: 3),
            padding: const EdgeInsets.symmetric(horizontal: 20),
            decoration: popBox(color: onTap == null ? Brand.slate200 : color, radius: 999, shadow: 3),
            child: Row(
              mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (icon != null) ...[Icon(icon, size: 18, color: fg), const SizedBox(width: 8)],
                Flexible(
                  child: Text(label,
                      maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: fg)),
                ),
              ],
            ),
          ),
        ),
      );
}

/// Ink outline + hard offset shadow, the website's signature "pop" box.
BoxDecoration popBox({Color color = Colors.white, double radius = 22, double shadow = 4, double border = 2, Color ink = Brand.ink}) =>
    BoxDecoration(
      color: color,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: ink, width: border),
      boxShadow: shadow <= 0 ? null : [BoxShadow(color: ink, offset: Offset(shadow, shadow))],
    );

/// White card with the website's soft shadow (`.vc-card`, `.qz-exam`).
BoxDecoration softCard({Color color = Colors.white, double radius = 26}) => BoxDecoration(
      color: color,
      borderRadius: BorderRadius.circular(radius),
      boxShadow: const [
        BoxShadow(color: Color(0x0A0B1220), offset: Offset(0, 1)),
        BoxShadow(color: Color(0x470B1220), blurRadius: 30, spreadRadius: -18, offset: Offset(0, 10)),
      ],
    );

/// "← All jobs" pill used at the top of detail pages.
class BackPill extends StatelessWidget {
  const BackPill({super.key, required this.label, this.onTap, this.outlined = true});
  final String label;
  final VoidCallback? onTap;
  final bool outlined;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: label,
        excludeSemantics: true,
        child: Material(
          color: Colors.white,
          shape: StadiumBorder(side: outlined ? const BorderSide(color: Brand.ink, width: 2) : BorderSide.none),
          elevation: outlined ? 0 : 0,
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: onTap ?? () => Navigator.of(context).maybePop(),
            child: Container(
              height: 44,
              padding: const EdgeInsets.fromLTRB(12, 0, 18, 0),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                const Icon(LucideIcons.chevronLeft, size: 18, color: Brand.ink),
                const SizedBox(width: 6),
                Text(label, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, color: Brand.ink)),
              ]),
            ),
          ),
        ),
      );
}

/// Round white icon button for the top of detail pages (share, save).
class RoundIconButton extends StatelessWidget {
  const RoundIconButton({super.key, required this.icon, required this.onTap, required this.tooltip, this.color = Brand.ink, this.active = false});
  final IconData icon;
  final VoidCallback? onTap;
  final String tooltip;
  final Color color;
  final bool active;

  @override
  Widget build(BuildContext context) => Tooltip(
        message: tooltip,
        child: Material(
          color: active ? const Color(0xFFFFF1E6) : Colors.white,
          shape: CircleBorder(side: BorderSide(color: active ? const Color(0xFFF97316) : Brand.slate200, width: 2)),
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onTap,
            child: SizedBox(width: 44, height: 44, child: Icon(icon, size: 19, color: color)),
          ),
        ),
      );
}

/// Small outlined sticker label (`.sy-sticker`).
class Sticker extends StatelessWidget {
  const Sticker(this.text, {super.key, this.bg = Colors.white, this.fg = Brand.ink, this.border = Brand.ink});
  final String text;
  final Color bg;
  final Color fg;
  final Color? border;

  @override
  Widget build(BuildContext context) => Container(
        height: 28,
        padding: const EdgeInsets.symmetric(horizontal: 11),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(99),
          border: border == null ? null : Border.all(color: border!, width: 1.5),
        ),
        child: Center(
          widthFactor: 1,
          child: Text(text, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: fg)),
        ),
      );
}

/// Section heading in the display face with an optional Lucide icon in front.
class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key, this.icon, this.iconColor = const Color(0xFFF97316), this.trailing, this.size = 20});
  final String text;
  final IconData? icon;
  final Color iconColor;
  final Widget? trailing;
  final double size;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 4, 4, 12),
        child: Row(children: [
          if (icon != null) ...[Icon(icon, size: size + 1, color: iconColor), const SizedBox(width: 8)],
          Expanded(child: Text(text, style: Fonts.display(size))),
          ?trailing,
        ]),
      );
}

/// Dashed hairline (`border-t border-dashed border-slate-200`).
class DashedLine extends StatelessWidget {
  const DashedLine({super.key, this.color = const Color(0xFFE2E8F0)});
  final Color color;

  @override
  Widget build(BuildContext context) => SizedBox(height: 1, width: double.infinity, child: CustomPaint(painter: _DashPainter(color)));
}

class _DashPainter extends CustomPainter {
  _DashPainter(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = color
      ..strokeWidth = 1;
    for (double x = 0; x < size.width; x += 7) {
      canvas.drawLine(Offset(x, 0.5), Offset(x + 4, 0.5), p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
