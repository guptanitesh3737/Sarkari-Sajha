import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../theme.dart';
import 'report_card.dart';

/// Top of the signed-in Profile: taped paper card with the avatar inside a pencil ring
/// that fills as the profile is completed, the name, a few facts and a coach line
/// saying what to fill next.
class ProfileHero extends StatelessWidget {
  const ProfileHero({
    super.key,
    required this.initials,
    required this.name,
    required this.email,
    required this.percent,
    required this.facts,
    this.nudge,
    this.onEditName,
    this.onNudge,
    this.photoUrl,
    this.onPhoto,
  });
  final String initials;
  final String name;
  final String email;

  /// Profile completeness 0–100; null while the profile loads.
  final int? percent;
  final List<String> facts;
  final String? nudge;
  final VoidCallback? onEditName;
  final VoidCallback? onNudge;

  /// Absolute URL of the profile photo, if any.
  final String? photoUrl;

  /// Opens the photo sheet (tapping the avatar).
  final VoidCallback? onPhoto;

  @override
  Widget build(BuildContext context) {
    final pct = percent;
    final done = pct != null && pct >= 100;
    final say = pct == null
        ? null
        : done
            ? tr('Your profile is complete. Well done!', 'प्रोफाइल पूरा भयो। स्याबास!')
            : nudge ?? tr('Fill in the rest of your details below.', 'बाँकी विवरण तल भर्नुहोस्।');
    return RcPaper(
      padding: const EdgeInsets.fromLTRB(16, 24, 16, 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              GestureDetector(
                onTap: onPhoto ?? onEditName,
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Stack(clipBehavior: Clip.none, children: [
                    SketchRing(
                      value: pct ?? 0,
                      size: 100,
                      stroke: 7,
                      color: done ? rcGood : Brand.sky500,
                      child: CircleAvatar(
                        radius: 34,
                        backgroundColor: Brand.sky200,
                        foregroundImage: photoUrl == null ? null : NetworkImage(photoUrl!),
                        child: Text(
                          initials,
                          style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: Brand.ink, letterSpacing: -0.5),
                        ),
                      ),
                    ),
                    if (onPhoto != null)
                      Positioned(
                        right: 4,
                        bottom: 6,
                        child: Semantics(
                          label: tr('Change photo', 'फोटो बदल्नुहोस्'),
                          child: Container(
                            width: 30,
                            height: 30,
                            decoration: BoxDecoration(color: Brand.ink, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2)),
                            child: const Icon(LucideIcons.camera, size: 15, color: Colors.white),
                          ),
                        ),
                      ),
                  ]),
                  if (pct != null)
                    Container(
                      margin: const EdgeInsets.only(top: 4),
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: const ShapeDecoration(color: Brand.ink, shape: StadiumBorder()),
                      child: Text(tr('$pct% filled', '${trNum(pct)}% पूरा'),
                          style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700)),
                    ),
                ]),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, letterSpacing: -0.4, color: Brand.ink, height: 1.15),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      email,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Brand.inkSoft, fontSize: 13),
                    ),
                    if (facts.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          for (final f in facts)
                            Container(
                              constraints: const BoxConstraints(maxWidth: 170),
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                              decoration: BoxDecoration(color: Brand.sky100, borderRadius: BorderRadius.circular(Radii.pill)),
                              child: Text(f,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Brand.ink)),
                            ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
          if (say != null) ...[
            const SizedBox(height: 18),
            Coach(
              pose: done ? 'cheer' : 'wave',
              text: say,
              action: !done && onNudge != null
                  ? FilledButton.icon(
                      style: FilledButton.styleFrom(minimumSize: const Size(0, 44)),
                      onPressed: onNudge,
                      icon: const Icon(LucideIcons.pencil, size: 18),
                      label: Text(tr('Add now', 'अहिले थप्नुहोस्')),
                    )
                  : null,
            ),
          ],
        ],
      ),
    );
  }
}

/// A pastel "picture card" holding one group of editable profile rows.
class ProfileFieldCard extends StatelessWidget {
  const ProfileFieldCard({
    super.key,
    required this.title,
    required this.tint,
    required this.children,
    required this.filled,
    required this.total,
    this.image,
    this.icon,
  });
  final String title;
  final Color tint;
  final List<Widget> children;
  final int filled;
  final int total;
  final String? image;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 14, 12, 10),
      decoration: BoxDecoration(
        color: tint,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: const Color(0x120B1220), width: 1.5),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 0, 4, 10),
            child: Row(children: [
              Transform.rotate(
                angle: -0.07,
                child: Container(
                  width: 40,
                  height: 40,
                  margin: const EdgeInsets.only(right: 2, bottom: 2),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Brand.ink, width: 1.5),
                    boxShadow: const [BoxShadow(color: Color(0xD90B1220), offset: Offset(2, 2))],
                  ),
                  child: Icon(icon ?? LucideIcons.user, color: Brand.ink, size: 20),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: Fonts.display(17, spacing: -0.2)),
              ),
              Semantics(
                label: '$filled of $total filled',
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  for (var i = 0; i < total; i++)
                    Container(
                      width: 9,
                      height: 9,
                      margin: const EdgeInsets.only(left: 4),
                      decoration: BoxDecoration(color: i < filled ? rcGood : const Color(0x240B1220), shape: BoxShape.circle),
                    ),
                ]),
              ),
            ]),
          ),
          for (var i = 0; i < children.length; i++) ...[
            if (i > 0) const SizedBox(height: 6),
            Material(
              color: Colors.white.withValues(alpha: 0.85),
              borderRadius: BorderRadius.circular(16),
              clipBehavior: Clip.antiAlias,
              child: children[i],
            ),
          ],
        ],
      ),
    );
  }
}
