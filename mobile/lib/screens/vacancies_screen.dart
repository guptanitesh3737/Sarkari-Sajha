import 'dart:async';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/vacancy.dart';
import '../services/api.dart';
import '../services/auth.dart';
import '../services/profile_store.dart';
import '../utils/dates.dart';
import '../utils/match.dart';
import '../utils/startup_log.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/report_card.dart';
import '../widgets/vacancies_parts.dart';
import '../widgets/announcement_strip.dart';
import '../widgets/push_ui.dart';
import '../widgets/sky.dart';
import '../widgets/vacancy_card.dart';
import '../widgets/vacancy_filters.dart';
import 'home_shell.dart';
import 'my_jobs_screen.dart';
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
  VacancyQuery _query = VacancyQuery.none;
  List<String> _districts = const [], _orgs = const [];

  /// Every public notice, only for the counts on the job-type chips.
  List<Vacancy>? _flat;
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
    ProfileStore.instance.addListener(_onProfile);
    ProfileStore.instance.load();
  }

  void _onProfile() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    ProfileStore.instance.removeListener(_onProfile);
    _debounce?.cancel();
    _search.dispose();
    _scroll.dispose();
    super.dispose();
  }

  /// Reloads the list. The first page (and the counts) draw from the saved copy at once and
  /// update when the server answers; [force] (pull to refresh) skips the in-memory copy.
  Future<void> _reload({bool force = false}) async {
    final gen = ++_generation;
    setState(() {
      _items.clear();
      _page = 0;
      _hasMore = true;
      _error = null;
      _loading = false;
    });
    _loadClosingSoon(force: force);
    if (force || _flat == null) _loadFlat(force: force);
    await _loadFirst(gen, force: force);
  }

  Future<void> _loadFlat({bool force = false}) async {
    try {
      if (force) {
        final all = await Api.instance.allVacancies(force: true);
        if (mounted) setState(() => _flat = all);
        return;
      }
      await for (final all in Api.instance.watchAllVacancies()) {
        if (mounted) setState(() => _flat = all);
      }
    } catch (_) {
      // Chip counts are optional.
    }
  }

  /// Page 1: saved copy first, then the fresh one. "Load more" waits until the fresh page
  /// is in, so later pages always continue the server's current order.
  Future<void> _loadFirst(int gen, {bool force = false}) async {
    setState(() => _loading = true);
    try {
      final pages = Api.instance.watchVacancies(search: _search.text, filter: _filter, query: _query, force: force);
      var n = 0;
      await for (final page in pages) {
        if (!mounted || gen != _generation) return;
        setState(() => _applyPage(page, replace: true));
        final label = n++ == 0 ? 'first_list_frame' : 'fresh_list_frame';
        WidgetsBinding.instance.addPostFrameCallback((_) => markStartup(label));
      }
    } catch (e) {
      if (!mounted || gen != _generation) return;
      setState(() => _error = e);
    } finally {
      if (mounted && gen == _generation) setState(() => _loading = false);
    }
  }

  void _applyPage(VacancyPage page, {bool replace = false}) {
    if (page.districts.isNotEmpty) _districts = page.districts;
    if (page.organizations.isNotEmpty) _orgs = page.organizations;
    if (replace) _items.clear();
    _items.addAll(page.items);
    _page = page.page;
    _total = page.total;
    _hasMore = page.hasMore && page.items.isNotEmpty;
    _error = null;
  }

  /// Notices of [category] in the current tab (from the flat list).
  int _typeCount(String? category) {
    final f = _flat;
    if (f == null) return 0;
    return f.where((v) {
      if (category != null && v.category != category) return false;
      final st = v.statusOn();
      return switch (_filter) {
        VacancyFilter.closed => st == DeadlineStatus.closed,
        VacancyFilter.closingSoon => st != DeadlineStatus.closed && v.deadline != null && v.deadline!.difference(DateTime.now()).inDays <= 7,
        VacancyFilter.open => st != DeadlineStatus.closed,
      };
    }).length;
  }

  Future<void> _openFilters() async {
    final q = await showVacancyFilters(context,
        query: _query, openTab: _filter == VacancyFilter.open, districts: _districts, organizations: _orgs);
    if (q == null || !mounted) return;
    setState(() => _query = q);
    _reload();
  }

  void _setCategory(String? c) {
    if (c == _query.category) return;
    setState(() => _query = _query.copyWith(category: c));
    _reload();
  }

  Future<void> _loadClosingSoon({bool force = false}) async {
    final q = _search.text;
    final query = _query;
    await Future.wait([
      for (final f in VacancyFilter.values)
        Api.instance.watchVacancies(limit: 1, filter: f, search: q, query: query, force: force).forEach((p) {
          if (mounted && q == _search.text && query == _query) setState(() => _counts[f] = p.total);
        }).catchError((_) {
          // Only used for the tab counts and one friendly sentence; skip quietly.
        }),
    ]);
  }

  Future<void> _loadMore() async {
    if (_loading || !_hasMore) return;
    if (_page == 0) return _loadFirst(_generation);
    final g = _generation;
    setState(() => _loading = true);
    try {
      final page = await Api.instance.vacancies(page: _page + 1, search: _search.text, filter: _filter, query: _query);
      if (!mounted || g != _generation) return;
      setState(() => _applyPage(page));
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
          const AnnouncementStrip(),
          const PushPromptCard(),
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
        for (final (i, (f, label, icon, bg, fg)) in [
          (VacancyFilter.open, tr('Open', 'खुला'), LucideIcons.doorOpen, const Color(0xFFDFF1E1), const Color(0xFF12803F)),
          (VacancyFilter.closingSoon, tr('Closing', 'सकिँदै'), LucideIcons.hourglass, const Color(0xFFFDF0D5), const Color(0xFFB45309)),
          (VacancyFilter.closed, tr('Closed', 'बन्द'), LucideIcons.lock, const Color(0xFFEEF2F6), const Color(0xFF667085)),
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

  /// Job-type chips (only types with notices in this tab), like the website.
  Widget _typeChips() {
    final types = vacancyTypes.where((t) => _flat == null || _typeCount(t.$1) > 0 || _query.category == t.$1).toList();
    return SizedBox(
      height: 46,
      child: ListView(scrollDirection: Axis.horizontal, clipBehavior: Clip.none, children: [
        for (final (id, label, icon) in [(null, tr('All jobs', 'सबै'), LucideIcons.briefcase), ...types])
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: _TypeChip(
              label: label,
              icon: icon,
              count: _flat == null ? null : _typeCount(id),
              selected: _query.category == id,
              onTap: () => _setCategory(id),
            ),
          ),
      ]),
    );
  }

  Widget _filterRow() {
    final sort = switch (_query.sortBy) {
      'newest' => tr('Newest first', 'नयाँ पहिले'),
      'most_viewed' => tr('Popular first', 'लोकप्रिय पहिले'),
      'most_saved' => tr('Most saved first', 'धेरै सुरक्षित पहिले'),
      _ => _filter == VacancyFilter.closed ? tr('Recently closed first', 'हालै बन्द भएका पहिले') : tr('Closing soonest first', 'छिटो बन्द हुने पहिले'),
    };
    final n = _query.count;
    return Row(children: [
      Expanded(child: Text(sort, style: rcHand(size: 15, color: Brand.inkSoft))),
      if (AuthService.instance.user != null) ...[
        OutlinedButton.icon(
          onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const MyJobsScreen())),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size(44, 44),
            padding: const EdgeInsets.symmetric(horizontal: 14),
            backgroundColor: Colors.white,
            side: const BorderSide(color: Brand.slate200, width: 2),
          ),
          icon: const Icon(LucideIcons.bookmark, size: 17),
          label: Text(tr('My jobs', 'मेरा जागिर')),
        ),
        const SizedBox(width: 8),
      ],
      OutlinedButton.icon(
        onPressed: _openFilters,
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(44, 44),
          padding: const EdgeInsets.symmetric(horizontal: 14),
          backgroundColor: n > 0 ? Brand.ink : Colors.white,
          foregroundColor: n > 0 ? Colors.white : Brand.ink,
          side: BorderSide(color: n > 0 ? Brand.ink : Brand.slate200, width: 2),
        ),
        icon: const Icon(LucideIcons.slidersHorizontal, size: 17),
        label: Text(n > 0 ? '${tr('Filters', 'फिल्टर')} · ${trNum(n)}' : tr('Filters', 'फिल्टर')),
      ),
    ]);
  }

  Widget _body() {
    final header = <Widget>[
      _hero(),
      const SizedBox(height: 20),
      _tabs(),
      const SizedBox(height: 14),
      _typeChips(),
      const SizedBox(height: 10),
      _filterRow(),
      const SizedBox(height: 12),
    ];
    final profile = ProfileStore.instance.profile;
    final showMatch = canMatch(profile);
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
      final searching = _search.text.isNotEmpty || _query.count > 0 || _query.category != null;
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
                    ? tr('I could not find a job for that.', 'त्यसका लागि कुनै जागिर भेटिनँ।')
                    : _filter == VacancyFilter.closed
                        ? tr('No closed jobs yet.', 'अहिलेसम्म बन्द जागिर छैन।')
                        : _filter == VacancyFilter.closingSoon
                            ? tr('Nothing closes this week.', 'यो हप्ता केही सकिँदैन।')
                            : tr('No job is open right now. I will show new ones here!', 'अहिले कुनै जागिर खुला छैन। नयाँ आए यहीँ देखाउँछु!'),
                textAlign: TextAlign.center,
                style: rcHand(size: 19),
              ),
              const SizedBox(height: 4),
              Text(
                searching
                    ? tr('Try other words or clear your filters.', 'फरक शब्द प्रयोग गर्नुहोस् वा फिल्टर हटाउनुहोस्।')
                    : tr('Pull down to refresh.', 'ताजा गर्न तल तान्नुहोस्।'),
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 13.5, color: Color(0xFF475569)),
              ),
            ]),
          ),
          const SizedBox(height: 22),
          InkPill(
            label: searching
                ? tr('Clear search and filters', 'खोज र फिल्टर हटाउनुहोस्')
                : _filter == VacancyFilter.closed
                    ? tr('Show open vacancies', 'खुला विज्ञापन देखाउनुहोस्')
                    : tr('See closed vacancies', 'बन्द भएका विज्ञापन हेर्नुहोस्'),
            onTap: searching
                ? () {
                    _search.clear();
                    _query = VacancyQuery.none;
                    _reload();
                  }
                : () => _setFilter(_filter == VacancyFilter.closed ? VacancyFilter.open : VacancyFilter.closed),
          ),
        ]),
      );
    }

    return RefreshIndicator(
      onRefresh: () => _reload(force: true),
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
            match: showMatch ? matchScore(v, profile!).score : null,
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
          label: Text(tr('Could not load more. Retry', 'थप लोड हुन सकेन। फेरि प्रयास')),
        ),
      );
    }
    if (!_hasMore && _items.length > 3) {
      return Padding(
        padding: const EdgeInsets.all(12),
        child: Center(child: Text(tr("You're all caught up", 'सबै हेरिसक्नुभयो'), style: const TextStyle(color: Brand.inkSoft))),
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
      line = tr('I found $total ${total == 1 ? 'job' : 'jobs'} for "$short".', '"$short" का लागि ${trNum(total)} जागिर भेटें।');
    } else if (filter == VacancyFilter.closed) {
      pose = 'read';
      line = tr('These jobs are closed. Look at them to get ready for the next round.', 'यी विज्ञापन बन्द भए। अर्को पटकको तयारीका लागि हेर्नुहोस्।');
    } else if (open == 0) {
      pose = 'sleep';
      line = tr('No job is open today. I check every day — come back soon!', 'आज कुनै जागिर खुला छैन। म हरेक दिन हेर्छु — छिट्टै फेरि आउनुहोस्!');
    } else if (open == null) {
      pose = 'search';
      line = tr('Let me look for open jobs…', 'खुला जागिर खोज्दैछु…');
    } else if ((closingSoon ?? 0) > 0) {
      pose = 'search';
      line = tr('$open ${open == 1 ? 'job is' : 'jobs are'} open. $closingSoon close this week — hurry!',
          '${trNum(open)} जागिर खुला छन्। ${trNum(closingSoon!)} यो हप्ता सकिन्छन् — छिटो गर्नुहोस्!');
    } else {
      pose = 'search';
      line = tr('$open ${open == 1 ? 'job is' : 'jobs are'} open for you right now.', 'अहिले ${trNum(open)} जागिर खुला छन्।');
    }

    final title = Fonts.display(33, weight: FontWeight.w600, height: 1.08);
    return RcPaper(
      tape: const Color(0xFFBFE0F7),
      padding: const EdgeInsets.fromLTRB(20, 26, 20, 20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(tr('Namaste! Find your sarkari job here', 'नमस्ते! आफ्नो सरकारी जागिर यहाँ खोज्नुहोस्'), style: rcHand(size: 17, color: const Color(0xFFC2410C))),
        const SizedBox(height: 6),
        Text.rich(
          TextSpan(children: [
            TextSpan(text: tr('Government jobs ', 'सरकारी जागिर ')),
            TextSpan(text: tr('open now', 'अहिले खुला'), style: title.copyWith(background: Paint()..color = const Color(0xFFFFD6A8))),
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
                decoration: InputDecoration(
                  hintText: tr('Type a job, office or notice no.', 'पद, कार्यालय वा विज्ञापन नम्बर लेख्नुहोस्'),
                  hintStyle: const TextStyle(color: Color(0xFF94A3B8)),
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
                tooltip: tr('Clear search', 'खोज हटाउनुहोस्'),
                onPressed: onClear,
                icon: const Icon(LucideIcons.x, size: 18, color: Color(0xFF94A3B8)),
              ),
            Material(
              color: Brand.ink,
              shape: const CircleBorder(),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: onSubmit,
                child: SizedBox(
                  width: 44,
                  height: 44,
                  child: Icon(LucideIcons.search, size: 20, color: Colors.white, semanticLabel: tr('Search', 'खोज्नुहोस्')),
                ),
              ),
            ),
          ]),
        ),
      ]),
    );
  }
}

/// Job-type chip: icon circle, label and count (website `.vc` type chips).
class _TypeChip extends StatelessWidget {
  const _TypeChip({required this.label, required this.icon, required this.count, required this.selected, required this.onTap});
  final String label;
  final IconData icon;
  final int? count;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: selected,
        child: Material(
          color: selected ? Brand.ink : Colors.white,
          shape: StadiumBorder(side: BorderSide(color: selected ? Brand.ink : Brand.slate200, width: 2)),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(6, 6, 14, 6),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(color: selected ? Colors.white24 : Brand.sky50, shape: BoxShape.circle),
                  child: Icon(icon, size: 15, color: selected ? Colors.white : Brand.ink),
                ),
                const SizedBox(width: 7),
                Text(label, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: selected ? Colors.white : Brand.ink)),
                if (count != null) ...[
                  const SizedBox(width: 6),
                  Text(trNum(count!),
                      style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: selected ? Colors.white70 : Brand.slate400)),
                ],
              ]),
            ),
          ),
        ),
      );
}
