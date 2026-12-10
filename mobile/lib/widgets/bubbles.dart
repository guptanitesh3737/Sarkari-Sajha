import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../theme.dart';

/// A chat bubble. The person's bubbles sit right in ink; the assistant's sit
/// left in white. Only the last bubble of a run gets the sharp [Radii.tail]
/// corner on the speaker's side.
class ChatBubble extends StatelessWidget {
  const ChatBubble({
    super.key,
    required this.text,
    this.mine = false,
    this.tail = true,
    this.hello = false,
    this.onTap,
    this.maxWidthFactor = 0.82,
  });

  final String text;
  final bool mine;
  final bool tail;
  final bool hello;
  final VoidCallback? onTap;
  final double maxWidthFactor;

  @override
  Widget build(BuildContext context) {
    const r = Radius.circular(Radii.bubble);
    const t = Radius.circular(Radii.tail);
    final radius = BorderRadius.only(
      topLeft: r,
      topRight: r,
      bottomLeft: tail && !mine ? t : r,
      bottomRight: tail && mine ? t : r,
    );
    final bubble = Container(
      constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * maxWidthFactor),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: mine ? Brand.bubbleUser : Brand.bubbleAi,
        borderRadius: radius,
        boxShadow: mine ? null : const [BoxShadow(color: Color(0x0F0B1220), blurRadius: 2, offset: Offset(0, 1))],
      ),
      child: Text(
        text,
        style: hello
            ? const TextStyle(
                fontSize: 22,
                height: 1.27,
                fontWeight: FontWeight.w700,
                letterSpacing: -0.3,
                color: Brand.ink,
              )
            : TextStyle(fontSize: 15, height: 1.47, color: mine ? Colors.white : Brand.ink),
      ),
    );
    if (onTap == null) return bubble;
    return Material(
      color: Colors.transparent,
      child: InkWell(borderRadius: radius, onTap: onTap, child: bubble),
    );
  }
}

/// Three pulsing dots in an assistant bubble while a reply is on its way.
class TypingBubble extends StatefulWidget {
  const TypingBubble({super.key});

  @override
  State<TypingBubble> createState() => _TypingBubbleState();
}

class _TypingBubbleState extends State<TypingBubble> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1200))
    ..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'Assistant is typing',
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
        decoration: const BoxDecoration(
          color: Brand.bubbleAi,
          borderRadius: BorderRadius.only(
            topLeft: Radius.circular(Radii.bubble),
            topRight: Radius.circular(Radii.bubble),
            bottomRight: Radius.circular(Radii.bubble),
            bottomLeft: Radius.circular(Radii.tail),
          ),
        ),
        child: AnimatedBuilder(
          animation: _c,
          builder: (_, _) => Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (var i = 0; i < 3; i++) ...[
                if (i > 0) const SizedBox(width: 5),
                Opacity(
                  opacity: _dot(i),
                  child: Container(
                    width: 7,
                    height: 7,
                    decoration: const BoxDecoration(color: Brand.sky500, shape: BoxShape.circle),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  double _dot(int i) {
    final p = (_c.value - i * 0.12) % 1.0;
    return p < 0.35 ? 0.35 + (p / 0.35) * 0.65 : (p < 0.7 ? 1.0 - ((p - 0.35) / 0.35) * 0.65 : 0.35);
  }
}

/// A tappable rounded chip (starter prompts, follow-ups, sectors).
class BubbleChip extends StatelessWidget {
  const BubbleChip(this.label, {super.key, this.onTap, this.selected = false, this.soft = false, this.icon});
  final String label;
  final VoidCallback? onTap;
  final bool selected;
  final bool soft;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final bg = selected ? Brand.ink : (soft ? Brand.sky100 : Colors.white);
    final fg = selected ? Colors.white : Brand.ink;
    return Material(
      color: bg,
      shape: StadiumBorder(side: BorderSide(color: selected || soft ? Colors.transparent : Brand.border)),
      child: InkWell(
        customBorder: const StadiumBorder(),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (icon != null) ...[Icon(icon, size: 15, color: fg), const SizedBox(width: 6)],
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: fg),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A white rounded group of tappable rows, like a phone's settings list.
class RowGroup extends StatelessWidget {
  const RowGroup({super.key, this.label, required this.children});
  final String? label;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (label != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
            child: Text(
              label!,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Brand.inkFaint),
            ),
          ),
        Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(22),
            border: Border.all(color: Brand.slate200, width: 1.5),
          ),
          child: Column(
            children: [
              for (var i = 0; i < children.length; i++) ...[
                if (i > 0) const Divider(height: 1, indent: 16, endIndent: 16),
                children[i],
              ],
            ],
          ),
        ),
      ],
    );
  }
}

/// One label → value row. An empty value reads "Add" in the accent colour.
class ValueRow extends StatelessWidget {
  const ValueRow({super.key, required this.label, this.value, this.onTap, this.danger = false});
  final String label;
  final String? value;
  final VoidCallback? onTap;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final has = value != null && value!.trim().isNotEmpty;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 56),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 8, 12, 8),
          child: Row(
            children: [
              Expanded(
                child: danger
                    ? Text(label, style: const TextStyle(fontSize: 15, color: Brand.red, fontWeight: FontWeight.w600))
                    : Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                        Text(label, style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft)),
                        if (has)
                          Text(value!,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Brand.ink)),
                      ]),
              ),
              if (!danger && !has)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(color: const Color(0xFFF97316), borderRadius: BorderRadius.circular(99)),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(LucideIcons.plus, size: 13, color: Colors.white),
                    const SizedBox(width: 4),
                    Text(tr('Add', 'थप्नुहोस्'), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Colors.white)),
                  ]),
                ),
              if (!danger) ...[
                const SizedBox(width: 6),
                const Icon(LucideIcons.chevronRight, size: 18, color: Brand.inkFaint),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Avatar inside a ring that fills with profile completeness.
class ProfileRing extends StatelessWidget {
  const ProfileRing({super.key, required this.initials, this.percent, this.onTap});
  final String initials;

  /// Null while the profile loads: the ring stays empty and the pill is hidden.
  final int? percent;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 96,
      height: 104,
      child: Stack(
        alignment: Alignment.topCenter,
        children: [
          SizedBox(
            width: 96,
            height: 96,
            child: CircularProgressIndicator(
              value: (percent ?? 0) / 100,
              strokeWidth: 5,
              strokeCap: StrokeCap.round,
              backgroundColor: Brand.sky100,
              color: Brand.sky500,
            ),
          ),
          Positioned(
            top: 9,
            child: GestureDetector(
              onTap: onTap,
              child: CircleAvatar(
                radius: 39,
                backgroundColor: Brand.sky200,
                child: Text(
                  initials,
                  style: const TextStyle(
                    fontSize: 26,
                    fontWeight: FontWeight.w700,
                    color: Brand.ink,
                    letterSpacing: -0.5,
                  ),
                ),
              ),
            ),
          ),
          if (percent != null)
            Positioned(
              bottom: 0,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: const ShapeDecoration(color: Brand.ink, shape: StadiumBorder()),
                child: Text(
                  '$percent%',
                  style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
