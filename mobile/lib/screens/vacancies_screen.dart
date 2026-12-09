import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../models/vacancy.dart';
import '../services/api.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/floating_art.dart';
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

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 400) _loadMore();
    });
    _reload();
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
    await _loadMore(gen: gen);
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
          height: 44,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            children: [
              for (final (f, label) in const [
                (VacancyFilter.open, 'Open'),
                (VacancyFilter.closingSoon, 'Closing soon'),
                (VacancyFilter.closed, 'Closed vacancies'),
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(label),
                    selected: _filter == f,
                    onSelected: (_) => _setFilter(f),
                  ),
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
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        itemCount: _items.length + 2,
        separatorBuilder: (_, i) => SizedBox(height: i == 0 ? 14 : 12),
        itemBuilder: (context, i) {
          if (i == 0) {
            final kind = _filter == VacancyFilter.closed ? 'closed' : 'open';
            return _Hero(count: '$_total $kind ${_total == 1 ? 'vacancy' : 'vacancies'}');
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

/// Top of the list: headline, live count and the floating laptop character (matches the website hero).
class _Hero extends StatelessWidget {
  const _Hero({required this.count});
  final String count;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(18, 16, 8, 12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Colors.white, Brand.sky100],
        ),
        boxShadow: Brand.softShadow,
      ),
      child: Row(children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Every verified sarkari vacancy',
                style: TextStyle(fontSize: 20, height: 1.15, fontWeight: FontWeight.w700, color: Brand.ink, letterSpacing: -0.4)),
            const SizedBox(height: 6),
            Text(count, style: const TextStyle(color: Brand.inkSoft, fontSize: 13, fontWeight: FontWeight.w500)),
          ]),
        ),
        FloatingArt(child: Image.asset('assets/illustrations/laptop.png', width: 96, height: 96)),
      ]),
    );
  }
}
