import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// The app's single icon family: Lucide (rounded 2px outline), used everywhere.
/// Screens name icons by meaning (`Glyph.seats`, `Glyph.calendar`...) instead of
/// picking glyphs ad hoc, so the same idea always gets the same icon.
///
///   AppIcon(Glyph.briefcase)                     // inherits IconTheme colour/size
///   AppIcon(Glyph.clock, size: 14, color: ...)   // inline with text
///   IconBadge(Glyph.money)                       // small tinted circle for list rows
enum Glyph {
  // Tabs.
  briefcase(LucideIcons.briefcase),
  book(LucideIcons.bookOpen),
  trophy(LucideIcons.trophy),
  person(LucideIcons.user),
  // Actions.
  search(LucideIcons.search),
  bookmark(LucideIcons.bookmark),
  bookmarked(LucideIcons.bookmarkCheck),
  share(LucideIcons.share2),
  edit(LucideIcons.pencil),
  filter(LucideIcons.funnel),
  sliders(LucideIcons.slidersHorizontal),
  retry(LucideIcons.rotateCcw),
  play(LucideIcons.play),
  external(LucideIcons.externalLink),
  signOut(LucideIcons.logOut),
  arrowRight(LucideIcons.arrowRight),
  chevronRight(LucideIcons.chevronRight),
  chevronLeft(LucideIcons.chevronLeft),
  chevronDown(LucideIcons.chevronDown),
  // Facts.
  calendar(LucideIcons.calendarDays),
  clock(LucideIcons.clock),
  timer(LucideIcons.timer),
  seats(LucideIcons.users),
  money(LucideIcons.banknote),
  location(LucideIcons.mapPin),
  level(LucideIcons.chartNoAxesColumnIncreasing),
  cap(LucideIcons.graduationCap),
  building(LucideIcons.landmark),
  idCard(LucideIcons.idCard),
  cake(LucideIcons.cake),
  hash(LucideIcons.hash),
  // Marks.
  check(LucideIcons.check),
  cross(LucideIcons.x),
  minus(LucideIcons.minus),
  checkCircle(LucideIcons.circleCheck),
  crossCircle(LucideIcons.circleX),
  minusCircle(LucideIcons.circleMinus),
  ring(LucideIcons.circle),
  info(LucideIcons.info),
  alert(LucideIcons.circleAlert),
  question(LucideIcons.circleHelp),
  // Things.
  flag(LucideIcons.flag),
  bulb(LucideIcons.lightbulb),
  doc(LucideIcons.fileText),
  star(LucideIcons.star),
  medal(LucideIcons.award),
  fire(LucideIcons.flame),
  bolt(LucideIcons.zap),
  shield(LucideIcons.shieldCheck),
  lock(LucideIcons.lock),
  unlock(LucideIcons.lockOpen),
  mail(LucideIcons.mail),
  eye(LucideIcons.eye),
  eyeOff(LucideIcons.eyeOff),
  home(LucideIcons.house),
  globe(LucideIcons.globe),
  cloudOff(LucideIcons.cloudOff),
  cloudDone(LucideIcons.cloudCheck),
  layers(LucideIcons.layers),
  laptop(LucideIcons.laptop),
  checklist(LucideIcons.listChecks),
  mic(LucideIcons.mic),
  keyboard(LucideIcons.keyboard),
  tag(LucideIcons.tag),
  party(LucideIcons.partyPopper),
  scroll(LucideIcons.scrollText);

  const Glyph(this.data);
  final IconData data;
}

/// Calm tints for [IconBadge]: a very light background and a matching icon colour.
enum IconTone {
  sky(Color(0xFFE8F1FB), Color(0xFF1F6FB2)),
  peach(Color(0xFFFDEEE4), Color(0xFFB5541A)),
  mint(Color(0xFFE6F4EA), Color(0xFF16794A)),
  rose(Color(0xFFFCEBEF), Color(0xFFB4385C)),
  sun(Color(0xFFFFF4D6), Color(0xFF946200)),
  lilac(Color(0xFFF0EDFB), Color(0xFF5B48A8)),
  good(Color(0xFFE6F4EA), Color(0xFF12A150)),
  bad(Color(0xFFFDECEA), Color(0xFFD03A2F)),
  grey(Color(0xFFF2F4F7), Color(0xFF475467));

  const IconTone(this.bg, this.fg);
  final Color bg;
  final Color fg;

  /// Matches the pastel tile colours in theme.dart.
  static IconTone forTile(Color tile) => switch (tile) {
        Brand.tilePeach => peach,
        Brand.tileMint => mint,
        Brand.tileLav => rose,
        _ => sky,
      };
}

/// One icon from the set. Reads colour and size from the surrounding [IconTheme]
/// when not given, so it drops into IconButton / FilledButton.icon / ListTile.
class AppIcon extends StatelessWidget {
  const AppIcon(this.glyph, {super.key, this.size, this.color, this.semanticLabel});
  final Glyph glyph;
  final double? size;
  final Color? color;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) => Icon(glyph.data, size: size, color: color, semanticLabel: semanticLabel);
}

/// A small icon on a subtle tinted circle, for list rows and fact tiles.
class IconBadge extends StatelessWidget {
  const IconBadge(this.glyph, {super.key, this.tone = IconTone.sky, this.size = 36});
  final Glyph glyph;
  final IconTone tone;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(color: tone.bg, shape: BoxShape.circle),
        alignment: Alignment.center,
        child: Icon(glyph.data, size: size * 0.5, color: tone.fg),
      );
}
