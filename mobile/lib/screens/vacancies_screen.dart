import 'dart:async';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../models/vacancy.dart';
import '../services/api.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/report_card.dart';
import '../widgets/vacancies_parts.dart';
import '../widgets/sky.dart';
import '../widgets/vacancy_card.dart';
import 'home_shell.dart';
import 'vacancy_detail_screen.dart';

class VacanciesScreen extends StatefulWidget {
  const VacanciesScreen({super.key});

  @override
  State<VacanciesScreen> createState() => _VacanciesScreenState();
}

class _VacanciesScreenState extends State<VacanciesScreen> {
  final _search = TextEditingController();
  final _scroll = ScrollController();
  Timer? _debounce;

  VacancyFilter _filter = VacancyFilter.open;
  final List<Vacancy> _items = [];
  int _page = 0;
  int _total = 0;
  bool _hasMore = true;
  bool _loading = false;
  Object? _error;
  int _generation = 0;

  /// Totals per tab (for the Open / Closing / Closed tiles and the coach line).
  final Map<VacancyFilter, int> _counts = {};
  int? get _closingSoon => _counts[VacancyFilter.closingSoon];

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 400) _loadMore();
    });
    _reload();
    SavedVacancies.instance.load();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _reload() async {
    final gen = ++_generation;
    setState(() {
      _items.clear();
      _page = 0;
      _hasMore = true;
      _error = null;
      _loading = false;
    });
    _loadClosingSoon();
    await _loadMore(gen: gen);
  }

  Future<void> _loadClosingSoon() async {
    final q = _search.text;
    await Future.wait([
      for (final f in VacancyFilter.values)
        Api.instance.vacancies(limit: 1, filter: f, search: q).then((p) {
          if (mounted && q == _search.text) setState(() => _counts[f] = p.total);
        }).catchError((_) {
          // Only used for the tab counts and one friendly sentence; skip quietly.
        }),
    ]);
  }

  Future<void> _loadMore({int? gen}) async {
    if (_loading || !_hasMore) return;
    final g = gen ?? _generation;
    setState(() => _loading = true);
    try {
      final page = await Api.instance.vacancies(page: _page + 1, search: _search.text, filter: _filter);
      if (!mounted || g != _generation) return;
      setState(() {
        _items.addAll(page.items);
        _page = page.page;
        _total = page.total;
        _hasMore = page.hasMore && page.items.isNotEmpty;
        _error = null;
      });
    } catch (e) {
      if (!mounted || g != _generation) return;
      setState(() => _error = e);
    } finally {
      if (mounted && g == _generation) setState(() => _loading = false);
    }
  }

  void _onSearchChanged(String _) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), _reload);
    setState(() {});
  }

  void _setFilter(VacancyFilter f) {
    if (f == _filter) return;
    setState(() => _filter = f);
    _reload();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(children: [
          TopBar(trailing: AccountButton(onTap: () => HomeShell.goTo(context, HomeShell.profile))),
          Expanded(child: _body()),
        ]),
      ),
    );
  }

  Widget _hero() => _Hero(
        total: _counts[_filter] ?? _total,
        openCount: _counts[VacancyFilter.open],
        filter: _filter,
        search: _search,
        closingSoon: _closingSoon,
        onChanged: _onSearchChanged,
        onSubmit: _reload,
        onClear: () {
          _search.clear();
          _reload();
        },
      );

  Widget _tabs() => Row(children: [
        for (final (i, (f, label, icon, bg, fg)) in const [
          (VacancyFilter.open, 'Open', LucideIcons.doorOpen, Color(0xFFDFF1E1), Color(0xFF12803F)),
          (VacancyFilter.closingSoon, 'Closing', LucideIcons.hourglass, Color(0xFFFDF0D5), Color(0xFFB45309)),
          (VacancyFilter.closed, 'Closed', LucideIcons.lock, Color(0xFFEEF2F6), Color(0xFF667085)),
        ].indexed) ...[
          if (i > 0) const SizedBox(width: 8),
          Expanded(
            child: _StatusTab(
              label: label,
              count: _counts[f],
              icon: icon,
              bg: bg,
              fg: fg,
              selected: _filter == f,
              onTap: () => _setFilter(f),
            ),
          ),
        ],
      ]);

  Widget _body() {
    final header = <Widget>[
      _hero(),
      const SizedBox(height: 20),
      _tabs(),
      const SizedBox(height: 16),
    ];
    Widget? state;
    if (_items.isEmpty && _loading) {
      state = Column(children: [
        for (var i = 0; i < 3; i++) ...[
          Container(
            height: 190,
            decoration: softCard(),
            padding: const EdgeInsets.all(16),
            child: const Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                SkeletonBox(width: 60, height: 60, radius: 20),
                SizedBox(width: 12),
                Expanded(child: SkeletonBox(height: 18)),
              ]),
              SizedBox(height: 18),
              SkeletonBox(width: 220, height: 30, radius: 99),
              Spacer(),
              SkeletonBox(width: 140, height: 18),
            ]),
          ),
          const SizedBox(height: 14),
        ],
      ]);
    } else if (_items.isEmpty && _error != null) {
      state = RcPaper(tape: null, child: ErrorView(error: _error!, onRetry: _reload));
    } else if (_items.isEmpty) {
      final searching = _search.text.isNotEmpty;
      state = RcPaper(
        tape: null,
        padding: const EdgeInsets.fromLTRB(20, 28, 20, 26),
        child: Column(children: [
          Image.asset(
              'assets/characters/${searching ? 'search' : _filter == VacancyFilter.closed ? 'think' : 'sleep'}.png',
              width: 136,
              height: 136),
          const SizedBox(height: 6),
          RcSay(
            child: Column(children: [
              Text(
                searching
                    ? 'I could not find a job for that.'
                    : _filter == VacancyFilter.closed
                        ? 'No closed jobs yet.'
                        : _filter == VacancyFilter.closingSoon
                            ? 'Nothing closes this week.'
                            : 'No job is open right now. I will show new ones here!',
                textAlign: TextAlign.center,
                style: rcHand(size: 19),
              ),
              const SizedBox(height: 4),
              Text(
                searching ? 'Try other words, or check the other tabs.' : 'Pull down to refresh.',
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 13.5, color: Color(0xFF475569)),
              ),
            ]),
          ),
          const SizedBox(height: 22),
          InkPill(
            label: searching
                ? 'Clear search'
                : _filter == VacancyFilter.closed
                    ? 'Show open vacancies'
                    : 'See closed vacancies',
            onTap: searching
                ? () {
                    _search.clear();
                    _reload();
                  }
                : () => _setFilter(_filter == VacancyFilter.closed ? VacancyFilter.open : VacancyFilter.closed),
          ),
        ]),
      );
    }

    return RefreshIndicator(
      onRefresh: _reload,
      child: ListView.builder(
        controller: _scroll,
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 18, 16, 120),
        itemCount: header.length + (state != null ? 1 : _items.length * 2 + 1),
        itemBuilder: (context, i) {
          if (i < header.length) return header[i];
          if (state != null) return state;
          final k = i - header.length;
          if (k == _items.length * 2) return _footer();
          if (k.isOdd) return const SizedBox(height: 14);
          final v = _items[k ~/ 2];
          return VacancyCard(
            vacancy: v,
            onTap: () => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => VacancyDetailScreen(idOrSlug: v.slug, initial: v),
            )),
          );
        },
      ),
    );
  }

  Widget _footer() {
    if (_loading) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: Center(child: SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2.5))),
      );
    }
    if (_error != null) {
      return Center(
        child: TextButton.icon(
          onPressed: () {
            setState(() => _error = null);
            _loadMore();
          },
          icon: const Icon(LucideIcons.refreshCw),
          label: const Text('Could not load more. Retry'),
        ),
      );
    }
    if (!_hasMore && _items.length > 3) {
      return const Padding(
        padding: EdgeInsets.all(12),
        child: Center(child: Text("You're all caught up", style: TextStyle(color: Brand.inkSoft))),
      );
    }
    return const SizedBox.shrink();
  }
}

/// Big Open / Closing / Closed switch tile (`.vc-tab`): icon square, count, label;
/// the selected one gets an ink outline and a hard shadow.
class _StatusTab extends StatelessWidget {
  const _StatusTab({
    required this.label,
    required this.count,
    required this.icon,
    required this.bg,
    required this.fg,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final int? count;
  final IconData icon;
  final Color bg;
  final Color fg;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: selected,
        label: '${count ?? ''} $label',
        excludeSemantics: true,
        child: GestureDetector(
          onTap: onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            height: 56,
            margin: const EdgeInsets.only(right: 3, bottom: 3),
            padding: const EdgeInsets.fromLTRB(7, 6, 8, 6),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: selected ? Brand.ink : Colors.transparent, width: 2),
              boxShadow: selected ? const [BoxShadow(color: Brand.ink, offset: Offset(3, 3))] : null,
            ),
            child: Row(children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(11)),
                child: Icon(icon, size: 18, color: fg),
              ),
              const SizedBox(width: 7),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [
                  Text(count == null ? '–' : '$count', maxLines: 1, style: Fonts.display(19, height: 1.05)),
                  Text(label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12, height: 1.2, fontWeight: FontWeight.w500, color: Color(0xFF64748B))),
                ]),
              ),
            ]),
          ),
        ),
      );
}

/// Top of the list, like the website hero: dotted paper with blue tape, a handwritten
/// hello, "Government jobs open now", a helper who explains the list and the search box.
class _Hero extends StatelessWidget {
  const _Hero({
    required this.total,
    required this.openCount,
    required this.filter,
    required this.search,
    required this.onChanged,
    required this.onSubmit,
    required this.onClear,
    this.closingSoon,
  });
  final int total;
  final int? openCount;
  final VacancyFilter filter;
  final TextEditingController search;
  final ValueChanged<String> onChanged;
  final VoidCallback onSubmit;
  final VoidCallback onClear;
  final int? closingSoon;

  @override
  Widget build(BuildContext context) {
    final q = search.text.trim();
    final open = openCount ?? (filter == VacancyFilter.open ? total : null);
    final String pose;
    final String line;
    if (q.isNotEmpty) {
      final short = q.length > 18 ? '${q.substring(0, 17)}…' : q;
      pose = 'search';
      line = 'I found $total ${total == 1 ? 'job' : 'jobs'} for "$short".';
    } else if (filter == VacancyFilter.closed) {
      pose = 'read';
      line = 'These jobs are closed. Look at them to get ready for the next round.';
    } else if (open == 0) {
      pose = 'sleep';
      line = 'No job is open today. I check every day — come back soon!';
    } else if (open == null) {
      pose = 'search';
      line = 'Let me look for open jobs…';
    } else if ((closingSoon ?? 0) > 0) {
      pose = 'search';
      line = '$open ${open == 1 ? 'job is' : 'jobs are'} open. $closingSoon close this week — hurry!';
    } else {
      pose = 'search';
      line = '$open ${open == 1 ? 'job is' : 'jobs are'} open for you right now.';
    }

    final title = Fonts.display(33, weight: FontWeight.w600, height: 1.08);
    return RcPaper(
      tape: const Color(0xFFBFE0F7),
      padding: const EdgeInsets.fromLTRB(20, 26, 20, 20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('Namaste! Find your sarkari job here', style: rcHand(size: 17, color: const Color(0xFFC2410C))),
        const SizedBox(height: 6),
        Text.rich(
          TextSpan(children: [
            const TextSpan(text: 'Government jobs '),
            TextSpan(text: 'open now', style: title.copyWith(background: Paint()..color = const Color(0xFFFFD6A8))),
          ]),
          style: title,
        ),
        const SizedBox(height: 18),
        Coach(pose: pose, text: line, size: 80),
        const SizedBox(height: 18),
        // Search: white pill with an ink outline and hard shadow.
        Container(
          height: 56,
          margin: const EdgeInsets.only(right: 3, bottom: 3),
          padding: const EdgeInsets.only(left: 16, right: 5),
          decoration: popBox(radius: 999, shadow: 3),
          child: Row(children: [
            const Icon(LucideIcons.search, size: 20, color: Color(0xFF64748B)),
            const SizedBox(width: 10),
            Expanded(
              child: TextField(
                controller: search,
                onChanged: onChanged,
                textInputAction: TextInputAction.search,
                onSubmitted: (_) => onSubmit(),
                style: const TextStyle(fontSize: 15.5, color: Brand.ink),
                decoration: const InputDecoration(
                  hintText: 'Type a job, office or notice no.',
                  hintStyle: TextStyle(color: Color(0xFF94A3B8)),
                  filled: false,
                  isCollapsed: true,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                ),
              ),
            ),
            if (q.isNotEmpty)
              IconButton(
                tooltip: 'Clear search',
                onPressed: onClear,
                icon: const Icon(LucideIcons.x, size: 18, color: Color(0xFF94A3B8)),
              ),
            Material(
              color: Brand.ink,
              shape: const CircleBorder(),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: onSubmit,
                child: const SizedBox(
                  width: 44,
                  height: 44,
                  child: Icon(LucideIcons.search, size: 20, color: Colors.white, semanticLabel: 'Search'),
                ),
              ),
            ),
          ]),
        ),
      ]),
    );
  }
}
