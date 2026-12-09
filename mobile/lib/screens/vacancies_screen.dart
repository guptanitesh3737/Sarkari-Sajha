import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../models/vacancy.dart';
import '../services/api.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/report_card.dart';
import '../widgets/vacancies_parts.dart';
import '../widgets/vacancy_card.dart';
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

  /// How many open jobs close within a week (for the coach line); null until known.
  int? _closingSoon;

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
    try {
      final p = await Api.instance.vacancies(limit: 1, filter: VacancyFilter.closingSoon);
      if (mounted) setState(() => _closingSoon = p.total);
    } catch (_) {
      // Only used for one friendly sentence; skip quietly.
    }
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
      appBar: AppBar(
        titleSpacing: 16,
        title: Row(children: [
          Image.asset('assets/logo.png', width: 30, height: 30),
          const SizedBox(width: 10),
          const Text('SarkariSajha'),
        ]),
      ),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
          child: TextField(
            controller: _search,
            onChanged: _onSearchChanged,
            textInputAction: TextInputAction.search,
            onSubmitted: (_) => _reload(),
            decoration: InputDecoration(
              hintText: 'Search posts, organisations, districts',
              prefixIcon: const Icon(Icons.search_rounded),
              suffixIcon: _search.text.isEmpty
                  ? null
                  : IconButton(
                      tooltip: 'Clear',
                      icon: const Icon(Icons.close_rounded),
                      onPressed: () {
                        _search.clear();
                        _reload();
                      },
                    ),
            ),
          ),
        ),
        SizedBox(
          height: 48,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
            children: [
              for (final (f, label, dot) in const [
                (VacancyFilter.open, 'Open', rcGood),
                (VacancyFilter.closingSoon, 'Closing soon', rcOk),
                (VacancyFilter.closed, 'Closed', rcLeft),
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: _FilterPill(label: label, dot: dot, selected: _filter == f, onTap: () => _setFilter(f)),
                ),
            ],
          ),
        ),
        Expanded(child: _body()),
      ]),
    );
  }

  Widget _body() {
    if (_items.isEmpty && _loading) return const SkeletonList();
    if (_items.isEmpty && _error != null) return ErrorView(error: _error!, onRetry: _reload);
    if (_items.isEmpty) {
      return RefreshIndicator(
        onRefresh: _reload,
        child: ListView(children: [
          MessageView(
            icon: Icons.search_off_rounded,
            illustration: 'book',
            character: 'search',
            title: _search.text.isNotEmpty ? 'No matching vacancies' : _emptyTitle(),
            message: _search.text.isNotEmpty
                ? 'Try a different word, or check the other tabs.'
                : _filter == VacancyFilter.closed
                    ? 'Notices move here after their last date.'
                    : 'Pull down to refresh, or see closed vacancies.',
            actionLabel: _filter == VacancyFilter.closed ? 'Show open vacancies' : 'See closed vacancies',
            onAction: () => _setFilter(_filter == VacancyFilter.closed ? VacancyFilter.open : VacancyFilter.closed),
          ),
        ]),
      );
    }
    return RefreshIndicator(
      onRefresh: _reload,
      child: ListView.separated(
        controller: _scroll,
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
        itemCount: _items.length + 2,
        separatorBuilder: (_, i) => SizedBox(height: i == 0 ? 18 : 14),
        itemBuilder: (context, i) {
          if (i == 0) {
            return _Hero(
              total: _total,
              filter: _filter,
              search: _search.text.trim(),
              closingSoon: _closingSoon,
            );
          }
          if (i == _items.length + 1) return _footer();
          final v = _items[i - 1];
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

  String _emptyTitle() => switch (_filter) {
        VacancyFilter.open => 'No open vacancies right now',
        VacancyFilter.closingSoon => 'Nothing closing this week',
        VacancyFilter.closed => 'No closed vacancies yet',
      };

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
          icon: const Icon(Icons.refresh_rounded),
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

/// Filter pill with a traffic-light dot; dark when selected. 44px tall.
class _FilterPill extends StatelessWidget {
  const _FilterPill({required this.label, required this.dot, required this.selected, required this.onTap});
  final String label;
  final Color dot;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: selected,
        child: Material(
          color: selected ? Brand.ink : Colors.white,
          shape: StadiumBorder(side: BorderSide(color: selected ? Brand.ink : Brand.border, width: 1.4)),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Container(
                  width: 10,
                  height: 10,
                  decoration: BoxDecoration(
                    color: dot,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: selected ? 1.5 : 0),
                  ),
                ),
                const SizedBox(width: 8),
                Text(label,
                    style: TextStyle(
                        fontSize: 14, fontWeight: FontWeight.w700, color: selected ? Colors.white : Brand.ink)),
              ]),
            ),
          ),
        ),
      );
}

/// Top of the list: dotted paper with tape, one big count and a coach who
/// says what it means in one plain sentence.
class _Hero extends StatelessWidget {
  const _Hero({required this.total, required this.filter, required this.search, this.closingSoon});
  final int total;
  final VacancyFilter filter;
  final String search;
  final int? closingSoon;

  @override
  Widget build(BuildContext context) {
    final jobs = total == 1 ? 'job' : 'jobs';
    final String label;
    final (String, String) coach;
    if (search.isNotEmpty) {
      label = '$jobs found';
      final q = search.length > 18 ? '${search.substring(0, 17)}…' : search;
      coach = ('search', 'I found $total $jobs for "$q". Tap one to see if you can apply.');
    } else {
      switch (filter) {
        case VacancyFilter.closed:
          label = 'closed $jobs';
          coach = ('read', 'These have closed. Read them to get ready for the next one.');
        case VacancyFilter.closingSoon:
          label = 'close this week';
          coach = ('think', total == 0 ? 'Nothing closes this week.' : 'Hurry! $total $jobs close in 7 days or less.');
        case VacancyFilter.open:
          label = '$jobs open now';
          final c = closingSoon;
          coach = c != null && c > 0
              ? ('wave', '$total $jobs open. $c ${c == 1 ? 'closes' : 'close'} this week.')
              : ('cheer', '$total $jobs open. Tap one to see if you can apply.');
      }
    }

    return RcPaper(
      padding: const EdgeInsets.fromLTRB(18, 22, 18, 18),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Text('SARKARI JOBS',
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, letterSpacing: 1.4, color: Brand.inkSoft)),
        const SizedBox(height: 6),
        Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Text('$total', style: rcBig(48)),
          const SizedBox(width: 10),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Text(label,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.15)),
            ),
          ),
        ]),
        const SizedBox(height: 2),
        Text('Checked from official notices', style: rcHand(size: 15, color: Brand.inkSoft)),
        const SizedBox(height: 14),
        Coach(pose: coach.$1, text: coach.$2),
      ]),
    );
  }
}
