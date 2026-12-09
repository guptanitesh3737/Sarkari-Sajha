import 'package:material_ui/material_ui.dart';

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
      padding: const EdgeInsets.fromLTRB(16, 24, 16, 18),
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
                    size: 100,
                    stroke: 7,
                    color: done ? rcGood : Brand.sky500,
                    child: CircleAvatar(
                      radius: 34,
                      backgroundColor: Brand.sky200,
                      child: Text(
                        initials,
                        style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: Brand.ink, letterSpacing: -0.5),
                      ),
                    ),
                  ),
                  if (pct != null)
                    Container(
                      margin: const EdgeInsets.only(top: 4),
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: const ShapeDecoration(color: Brand.ink, shape: StadiumBorder()),
                      child: Text('$pct% filled',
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
                      icon: const Icon(Icons.edit_rounded, size: 18),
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
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final complete = filled >= total;
    final fallback = Container(
      width: 48,
      height: 48,
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.75), shape: BoxShape.circle),
      child: Icon(icon ?? Icons.person_rounded, color: Brand.ink, size: 26),
    );
    return Container(
      padding: const EdgeInsets.fromLTRB(8, 10, 8, 8),
      decoration: BoxDecoration(color: tint, borderRadius: BorderRadius.circular(Radii.card + 2)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(6, 0, 6, 10),
            child: Row(children: [
              SizedBox(
                width: 52,
                height: 52,
                child: Center(
                  child: image != null
                      ? Image.asset(image!, width: 52, height: 52, fit: BoxFit.contain, errorBuilder: (_, _, _) => fallback)
                      : fallback,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, letterSpacing: -0.2, color: Brand.ink)),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: complete ? Colors.white : Colors.white.withValues(alpha: 0.6),
                  borderRadius: BorderRadius.circular(Radii.pill),
                ),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  Icon(complete ? Icons.check_circle_rounded : Icons.radio_button_unchecked_rounded,
                      size: 15, color: complete ? rcGood : Brand.inkSoft),
                  const SizedBox(width: 4),
                  Text('$filled/$total',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: complete ? rcGood : Brand.inkSoft)),
                ]),
              ),
            ]),
          ),
          Container(
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(Radii.card - 4)),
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
