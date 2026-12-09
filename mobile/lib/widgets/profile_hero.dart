import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'report_card.dart';
import 'app_icons.dart';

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

  @override
  Widget build(BuildContext context) {
    final pct = percent;
    final done = pct != null && pct >= 100;
    final say = pct == null
        ? null
        : done
            ? 'Your profile is complete. Well done!'
            : nudge ?? 'Fill in the rest of your details below.';
    return RcPaper(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              GestureDetector(
                onTap: onEditName,
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  SketchRing(
                    value: pct ?? 0,
                    size: 76,
                    stroke: 5,
                    color: done ? rcGood : Brand.sky500,
                    child: CircleAvatar(
                      radius: 27,
                      backgroundColor: Brand.sky100,
                      child: Text(
                        initials,
                        style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w700, color: Brand.ink, letterSpacing: -0.3),
                      ),
                    ),
                  ),
                  if (pct != null)
                    Container(
                      margin: const EdgeInsets.only(top: 4),
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      child: Text('$pct% filled',
                          style: const TextStyle(color: Brand.inkSoft, fontSize: 12, fontWeight: FontWeight.w600)),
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
                      style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700, letterSpacing: -0.3, color: Brand.ink, height: 1.15),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      email,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Brand.inkSoft, fontSize: 13),
                    ),
                    if (facts.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(facts.join(' · '),
                          maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, color: Brand.inkSoft)),
                    ],
                  ],
                ),
              ),
            ],
          ),
          if (say != null) ...[
            const SizedBox(height: 14),
            Coach(
              pose: done ? 'cheer' : 'wave',
              text: say,
              action: !done && onNudge != null
                  ? FilledButton.icon(
                      style: FilledButton.styleFrom(minimumSize: const Size(0, 44)),
                      onPressed: onNudge,
                      icon: const AppIcon(Glyph.edit, size: 18),
                      label: const Text('Add now'),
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
  final Glyph? icon;

  @override
  Widget build(BuildContext context) {
    final complete = filled >= total;
    final badge = IconBadge(icon ?? Glyph.person, tone: IconTone.forTile(tint), size: 36);
    return Container(
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(Radii.card), border: Border.all(color: Brand.border)),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 12, 8),
            child: Row(children: [
              badge,
              const SizedBox(width: 12),
              Expanded(
                child: Text(title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600, letterSpacing: -0.2, color: Brand.ink)),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: complete ? Brand.greenBg : Brand.greyBg,
                  borderRadius: BorderRadius.circular(Radii.pill),
                ),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  AppIcon(complete ? Glyph.checkCircle : Glyph.ring,
                      size: 15, color: complete ? rcGood : Brand.inkSoft),
                  const SizedBox(width: 4),
                  Text('$filled/$total',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: complete ? rcGood : Brand.inkSoft)),
                ]),
              ),
            ]),
          ),
          Container(
            decoration: const BoxDecoration(border: Border(top: BorderSide(color: Brand.border))),
            child: Column(children: [
              for (var i = 0; i < children.length; i++) ...[
                if (i > 0) const Divider(height: 1, indent: 16, endIndent: 16),
                children[i],
              ],
            ]),
          ),
        ],
      ),
    );
  }
}
