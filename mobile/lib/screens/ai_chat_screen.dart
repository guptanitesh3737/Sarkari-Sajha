import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../models/json.dart';
import '../services/api.dart';
import '../services/auth.dart';
import '../theme.dart';
import '../widgets/bubbles.dart';
import '../widgets/common.dart';
import 'auth_screen.dart';
import 'vacancy_detail_screen.dart';

/// The AI assistant as a chat of bubbles: the person on the right in ink,
/// the assistant on the left in white, with matching vacancies as small
/// cards under its reply.
class AiChatScreen extends StatefulWidget {
  const AiChatScreen({super.key});

  @override
  State<AiChatScreen> createState() => _AiChatScreenState();
}

class _Msg {
  _Msg.me(this.text) : mine = true, data = null;
  _Msg.ai(this.text, {this.data}) : mine = false;
  final String text;
  final bool mine;
  final Json? data;
  String? rating;
}

class _AiChatScreenState extends State<AiChatScreen> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  final _msgs = <_Msg>[];
  bool _busy = false;

  static const _starters = [
    ('Jobs for my qualification', 'What jobs match my qualification and profile?'),
    ('Closing this week', 'Which vacancies close this week?'),
    ('Lok Sewa syllabus', 'What should I study for Lok Sewa Section Officer exam?'),
    ('30-day study plan', 'Give me a 30-day preparation plan.'),
    ('+2 level jobs', 'What government jobs can I apply for with a +2 (Higher Secondary) qualification?'),
  ];

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _send([String? preset]) async {
    final q = (preset ?? _input.text).trim();
    if (q.isEmpty || _busy) return;
    final history = [
      for (final m in _msgs.length > 4 ? _msgs.sublist(_msgs.length - 4) : _msgs)
        {'role': m.mine ? 'user' : 'assistant', 'content': m.text},
    ];
    setState(() {
      _msgs.add(_Msg.me(q));
      _busy = true;
      if (preset == null) _input.clear();
    });
    _toEnd();
    try {
      final data = await Api.instance.aiChat(q, history: history);
      if (!mounted) return;
      setState(() => _msgs.add(_Msg.ai(str(data['replySummary']) ?? '', data: data)));
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _msgs.add(_Msg.ai(e.message)));
    } finally {
      if (mounted) setState(() => _busy = false);
      _toEnd();
    }
  }

  void _toEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(
          _scroll.position.maxScrollExtent + 200,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _rate(_Msg m, String rating) async {
    setState(() => m.rating = rating);
    try {
      await Api.instance.aiFeedback(m.text, rating);
    } catch (_) {
      /* best effort */
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: AuthService.instance,
      builder: (context, _) {
        final user = AuthService.instance.user;
        final first = (user?.displayName ?? '').split(' ').first;
        return Scaffold(
          appBar: AppBar(
            titleSpacing: 4,
            title: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(Icons.auto_awesome_rounded, size: 13, color: Brand.accentInk),
                    SizedBox(width: 5),
                    Text(
                      'Grounded in live vacancies',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: Brand.accentInk),
                    ),
                  ],
                ),
                Text('AI Assistant'),
              ],
            ),
          ),
          body: Column(
            children: [
              Expanded(
                child: ListView(
                  controller: _scroll,
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                  children: [
                    ChatBubble(text: first.isEmpty ? 'Namaste!' : 'Namaste, $first', hello: true, tail: false),
                    const SizedBox(height: 4),
                    const ChatBubble(text: 'Ask me about government jobs, Lok Sewa syllabus or a study plan.'),
                    if (user == null) ...[
                      const SizedBox(height: 4),
                      ChatBubble(
                        text: 'Sign in first so I can match vacancies to your profile.',
                        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const AuthScreen())),
                      ),
                    ],
                    if (_msgs.isEmpty && user != null) ...[
                      const SizedBox(height: 14),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [for (final s in _starters) BubbleChip(s.$1, onTap: () => _send(s.$2))],
                      ),
                    ],
                    for (var i = 0; i < _msgs.length; i++) ...[
                      const SizedBox(height: 14),
                      _msgs[i].mine
                          ? Align(
                              alignment: Alignment.centerRight,
                              child: ChatBubble(text: _msgs[i].text, mine: true),
                            )
                          : _AiRun(
                              msg: _msgs[i],
                              latest: i == _msgs.length - 1 && !_busy,
                              onAsk: _send,
                              onRate: (r) => _rate(_msgs[i], r),
                            ),
                    ],
                    if (_busy) ...[
                      const SizedBox(height: 14),
                      const Align(alignment: Alignment.centerLeft, child: TypingBubble()),
                      const Padding(
                        padding: EdgeInsets.fromLTRB(6, 4, 0, 0),
                        child: Text('Searching vacancies…', style: TextStyle(fontSize: 11, color: Brand.inkFaint)),
                      ),
                    ],
                  ],
                ),
              ),
              _Composer(controller: _input, busy: _busy, enabled: user != null, onSend: () => _send()),
            ],
          ),
        );
      },
    );
  }
}

/// One assistant reply: bubbles, vacancy cards, sources pill, actions, follow-ups.
class _AiRun extends StatelessWidget {
  const _AiRun({required this.msg, required this.latest, required this.onAsk, required this.onRate});
  final _Msg msg;
  final bool latest;
  final void Function(String) onAsk;
  final void Function(String) onRate;

  @override
  Widget build(BuildContext context) {
    final d = msg.data;
    final parts = _split(msg.text);
    final matches = mapList(d?['databaseMatches']);
    final sources = mapList(d?['officialSourceInfo']);
    final followUps = latest ? strList(d?['suggestedNextQuestions']) : const <String>[];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < parts.length; i++) ...[
          if (i > 0) const SizedBox(height: 4),
          ChatBubble(text: parts[i], tail: i == parts.length - 1),
        ],
        if (matches.isNotEmpty) ...[
          const SizedBox(height: 6),
          SizedBox(
            height: 128,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: matches.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (_, i) => _MatchCard(m: matches[i]),
            ),
          ),
        ],
        if (sources.isNotEmpty) ...[const SizedBox(height: 6), _SourcesPill(sources: sources)],
        if (d != null) ...[
          const SizedBox(height: 4),
          const Padding(
            padding: EdgeInsets.only(left: 6),
            child: Row(
              children: [
                Icon(Icons.auto_awesome_rounded, size: 12, color: Brand.sky500),
                SizedBox(width: 5),
                Text('From live vacancy data', style: TextStyle(fontSize: 11, color: Brand.inkFaint)),
              ],
            ),
          ),
          Row(
            children: [
              _IconAction(
                Icons.copy_rounded,
                'Copy',
                onTap: () {
                  Clipboard.setData(ClipboardData(text: msg.text));
                  showSnack(context, 'Copied');
                },
              ),
              _IconAction(
                Icons.thumb_up_alt_outlined,
                'Helpful',
                pressed: msg.rating == 'helpful',
                onTap: () => onRate('helpful'),
              ),
              _IconAction(
                Icons.thumb_down_alt_outlined,
                'Not helpful',
                pressed: msg.rating == 'not_helpful',
                onTap: () => onRate('not_helpful'),
              ),
            ],
          ),
        ],
        if (followUps.isNotEmpty)
          SizedBox(
            height: 40,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: followUps.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (_, i) => BubbleChip(followUps[i], onTap: () => onAsk(followUps[i])),
            ),
          ),
      ],
    );
  }

  /// Splits a long reply into up to three bubbles at sentence breaks.
  static List<String> _split(String text) {
    final t = text.trim();
    final paras = t.split(RegExp(r'\n{2,}')).where((p) => p.trim().isNotEmpty).toList();
    if (paras.length > 1) return paras.length <= 3 ? paras : [paras[0], paras[1], paras.sublist(2).join('\n\n')];
    if (t.length <= 180) return [t];
    final sentences = RegExp(r'[^.!?।]+[.!?।]+\s*|[^.!?।]+$').allMatches(t).map((m) => m.group(0)!.trim()).toList();
    if (sentences.length < 2) return [t];
    final target = (t.length / (sentences.length < 3 ? sentences.length : 3)).ceil();
    final out = <String>[];
    var cur = '';
    for (final s in sentences) {
      if (cur.isNotEmpty && cur.length + s.length > target && out.length < 2) {
        out.add(cur);
        cur = s;
      } else {
        cur = cur.isEmpty ? s : '$cur $s';
      }
    }
    if (cur.isNotEmpty) out.add(cur);
    return out;
  }
}

class _MatchCard extends StatelessWidget {
  const _MatchCard({required this.m});
  final Json m;

  @override
  Widget build(BuildContext context) {
    final days = intOf(m['daysRemaining']);
    final soon = m['isClosingSoon'] == true || (days != null && days <= 7);
    final id = str(m['vacancyId']);
    final posts = intOf(m['posts']);
    return SizedBox(
      width: 216,
      child: Material(
        color: Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Radii.md),
          side: const BorderSide(color: Brand.border),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(Radii.md),
          onTap: id == null
              ? null
              : () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => VacancyDetailScreen(idOrSlug: id))),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  str(m['organization']) ?? '',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 11, color: Brand.inkFaint),
                ),
                const SizedBox(height: 2),
                Text(
                  str(m['title']) ?? '',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 14, height: 1.35, fontWeight: FontWeight.w600, color: Brand.ink),
                ),
                const SizedBox(height: 2),
                Text(
                  [if (posts != null) '$posts ${posts == 1 ? 'post' : 'posts'}', ?str(m['qualification'])].join(' · '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12, color: Brand.inkSoft),
                ),
                const Spacer(),
                Row(
                  children: [
                    Pill(
                      days != null ? '$days ${days == 1 ? 'day' : 'days'} left' : (str(m['deadline']) ?? ''),
                      fg: soon ? Brand.amber : Brand.accentInk,
                      bg: soon ? Brand.amberBg : Brand.sky100,
                    ),
                    const Spacer(),
                    if (id != null)
                      const Text(
                        'View',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Brand.accentInk),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SourcesPill extends StatefulWidget {
  const _SourcesPill({required this.sources});
  final List<Json> sources;

  @override
  State<_SourcesPill> createState() => _SourcesPillState();
}

class _SourcesPillState extends State<_SourcesPill> {
  bool _open = false;

  @override
  Widget build(BuildContext context) {
    final n = widget.sources.length;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        BubbleChip(
          '$n official ${n == 1 ? 'source' : 'sources'}',
          soft: true,
          icon: _open ? Icons.expand_less_rounded : Icons.menu_book_outlined,
          onTap: () => setState(() => _open = !_open),
        ),
        if (_open)
          Container(
            margin: const EdgeInsets.only(top: 8),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(Radii.md),
              border: Border.all(color: Brand.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final s in widget.sources) ...[
                  Text(
                    str(s['topic']) ?? '',
                    style: const TextStyle(fontWeight: FontWeight.w600, color: Brand.ink),
                  ),
                  const SizedBox(height: 4),
                  BulletList(strList(s['rules'])),
                  if (str(s['officialReference']) != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Text(
                        str(s['officialReference'])!,
                        style: const TextStyle(fontSize: 11, color: Brand.inkFaint),
                      ),
                    ),
                ],
              ],
            ),
          ),
      ],
    );
  }
}

class _IconAction extends StatelessWidget {
  const _IconAction(this.icon, this.label, {required this.onTap, this.pressed = false});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool pressed;

  @override
  Widget build(BuildContext context) {
    return IconButton(
      tooltip: label,
      onPressed: onTap,
      iconSize: 18,
      style: IconButton.styleFrom(
        backgroundColor: pressed ? Brand.sky100 : Colors.transparent,
        foregroundColor: pressed ? Brand.ink : Brand.inkFaint,
      ),
      icon: Icon(icon),
    );
  }
}

class _Composer extends StatelessWidget {
  const _Composer({required this.controller, required this.busy, required this.enabled, required this.onSend});
  final TextEditingController controller;
  final bool busy;
  final bool enabled;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 4, 12, 10),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.fromLTRB(18, 4, 5, 4),
              decoration: ShapeDecoration(
                color: Colors.white,
                shape: const StadiumBorder(side: BorderSide(color: Brand.border)),
                shadows: Brand.softShadow,
              ),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: controller,
                      enabled: enabled && !busy,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => onSend(),
                      style: const TextStyle(fontSize: 15),
                      decoration: const InputDecoration(
                        hintText: 'Ask about jobs, deadlines or syllabus',
                        hintStyle: TextStyle(color: Brand.inkFaint),
                        filled: false,
                        border: InputBorder.none,
                        enabledBorder: InputBorder.none,
                        focusedBorder: InputBorder.none,
                        disabledBorder: InputBorder.none,
                        contentPadding: EdgeInsets.symmetric(vertical: 12),
                      ),
                    ),
                  ),
                  ListenableBuilder(
                    listenable: controller,
                    builder: (_, _) {
                      final can = enabled && !busy && controller.text.trim().isNotEmpty;
                      return IconButton.filled(
                        tooltip: 'Send',
                        onPressed: can ? onSend : null,
                        style: IconButton.styleFrom(
                          backgroundColor: Brand.ink,
                          foregroundColor: Colors.white,
                          disabledBackgroundColor: Brand.ink.withValues(alpha: 0.3),
                          disabledForegroundColor: Colors.white,
                          fixedSize: const Size(42, 42),
                        ),
                        icon: const Icon(Icons.arrow_upward_rounded, size: 20),
                      );
                    },
                  ),
                ],
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'AI can be wrong. Final rules are set by Lok Sewa Aayog.',
              style: TextStyle(fontSize: 11, color: Brand.inkFaint),
            ),
          ],
        ),
      ),
    );
  }
}
