import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';

import '../config.dart';
import '../models/json.dart';
import '../models/vacancy.dart';
import '../services/api.dart';
import '../services/auth.dart';
import '../services/tracker.dart';
import '../utils/vacancy_role.dart';
import '../theme.dart';
import '../utils/dates.dart';
import '../widgets/common.dart';
import 'auth_screen.dart';

class VacancyDetailScreen extends StatefulWidget {
  const VacancyDetailScreen({super.key, required this.idOrSlug, this.initial});
  final String idOrSlug;

  /// List-row data shown instantly while the full record loads.
  final Vacancy? initial;

  @override
  State<VacancyDetailScreen> createState() => _VacancyDetailScreenState();
}

class _VacancyDetailScreenState extends State<VacancyDetailScreen> {
  Vacancy? _v;
  Object? _error;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _v = widget.initial;
    _load();
    if (AuthService.instance.isSignedIn && !Tracker.instance.loaded) {
      Tracker.instance.refresh().catchError((_) {});
    }
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final v = await Api.instance.vacancy(widget.idOrSlug);
      if (mounted) setState(() => _v = v);
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _toggleSave() async {
    final v = _v;
    if (v == null) return;
    if (!AuthService.instance.isSignedIn) {
      final ok = await Navigator.of(context).push<bool>(
        MaterialPageRoute(builder: (_) => const AuthScreen(reason: 'Sign in to save vacancies to your tracker.')),
      );
      if (ok != true || !mounted) return;
      await Tracker.instance.refresh().catchError((_) {});
      if (!mounted) return;
    }
    setState(() => _saving = true);
    try {
      final saved = await Tracker.instance.toggle(v.id);
      if (mounted) showSnack(context, saved ? 'Saved to your tracker' : 'Removed from your tracker');
    } catch (e) {
      if (mounted) showSnack(context, e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _share() {
    final v = _v;
    if (v == null) return;
    final url = AppConfig.vacancyUrl(v.slug);
    final deadline = v.deadline == null ? '' : '\nDeadline: ${formatDay(v.deadline, withYear: true)}';
    SharePlus.instance.share(ShareParams(text: '${v.title}\n${v.organization}$deadline\n$url', subject: v.title));
  }

  void _apply() {
    final v = _v;
    if (v == null) return;
    Api.instance.trackApplyClick(v.id);
    openUrl(context, v.applyUrl);
  }

  @override
  Widget build(BuildContext context) {
    final v = _v;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Vacancy'),
        actions: [
          if (v != null) IconButton(tooltip: 'Share', onPressed: _share, icon: const Icon(Icons.share_outlined)),
          if (v != null)
            ListenableBuilder(
              listenable: Tracker.instance,
              builder: (context, _) {
                final saved = Tracker.instance.forVacancy(v.id) != null;
                return IconButton(
                  tooltip: saved ? 'Remove from tracker' : 'Save to tracker',
                  onPressed: _saving ? null : _toggleSave,
                  icon: Icon(saved ? Icons.bookmark_rounded : Icons.bookmark_border_rounded),
                );
              },
            ),
        ],
      ),
      body: v == null
          ? (_error != null ? ErrorView(error: _error!, onRetry: _load) : const SkeletonList(count: 3))
          : RefreshIndicator(onRefresh: _load, child: _content(v)),
      bottomNavigationBar: v == null ? null : _bottomBar(v),
    );
  }

  Widget _bottomBar(Vacancy v) {
    final closed = v.statusOn() == DeadlineStatus.closed;
    return SafeArea(
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
        decoration: const BoxDecoration(
          color: Colors.white,
          border: Border(top: BorderSide(color: Brand.border)),
        ),
        child: Row(children: [
          Expanded(
            child: OutlinedButton.icon(
              onPressed: () => openUrl(context, v.noticeUrl),
              icon: const Icon(Icons.description_outlined, size: 18),
              label: const Text('Official notice'),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: FilledButton.icon(
              onPressed: v.applyUrl == null ? null : _apply,
              icon: const Icon(Icons.open_in_new_rounded, size: 18),
              label: Text(closed ? 'Apply portal' : 'Apply now'),
            ),
          ),
        ]),
      ),
    );
  }

  Widget _content(Vacancy v) {
    final status = v.statusOn();
    final facts = <(IconData, String, String)>[
      if (v.posts != null) (Icons.groups_2_outlined, 'Posts', '${v.posts}'),
      if (v.level != null) (Icons.stairs_outlined, 'Level', v.level!),
      (Icons.event_outlined, 'Deadline', formatRaw(v.deadlineRaw)),
      if (v.fee != null) (Icons.payments_outlined, 'Fee', 'NPR ${v.fee}'),
      if (v.province != null || v.district != null)
        (Icons.place_outlined, 'Location', [v.province, v.district].whereType<String>().join(' · ')),
      if (v.employmentType != null) (Icons.badge_outlined, 'Type', v.employmentType!),
      if (v.examDate != null) (Icons.edit_calendar_outlined, 'Exam', formatRaw(v.examDate)),
      if (v.salary != null && !isPlaceholder(v.salary)) (Icons.account_balance_wallet_outlined, 'Salary', v.salary!),
    ];

    final eligibility = <String>[
      if (v.qualification != null) 'Minimum qualification: ${v.qualification}',
      if (v.requiredField != null && !isPlaceholder(v.requiredField)) v.requiredField!,
      if (v.ageText != null) 'Age: ${v.ageText}',
      if (v.experience != null && !isPlaceholder(v.experience)) 'Experience: ${v.experience}',
    ];

    final timeline = <(String, String?)>[
      ('Notice published', v.publishedAt),
      ('Applications open', v.startDate),
      ('Last date (single fee)', v.deadlineRaw),
      ('Last date (double fee)', v.doubleFeeDeadline),
      ('Written exam', v.examDate),
    ].where((e) => parseDay(e.$2) != null).toList();

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Center(child: RoleAvatar(vacancyRole(v), size: 120, dim: status == DeadlineStatus.closed)),
        const SizedBox(height: 14),
        Wrap(spacing: 8, runSpacing: 8, children: [
          StatusChip(status),
          Pill(deadlineHint(v.deadline), fg: Brand.inkSoft, bg: Colors.white, icon: Icons.schedule_rounded),
          if (v.category != null) Pill(v.category!, fg: Brand.inkSoft, bg: Brand.sky100),
        ]),
        const SizedBox(height: 12),
        Text(v.title,
            style: const TextStyle(
                fontSize: 22, fontWeight: FontWeight.w700, color: Brand.ink, height: 1.25, letterSpacing: -0.3)),
        if (v.titleNp != null) ...[
          const SizedBox(height: 4),
          Text(v.titleNp!, style: const TextStyle(fontSize: 15, color: Brand.inkSoft)),
        ],
        const SizedBox(height: 8),
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Padding(
            padding: EdgeInsets.only(top: 2),
            child: Icon(Icons.account_balance_outlined, size: 16, color: Brand.inkSoft),
          ),
          const SizedBox(width: 6),
          Expanded(
            child: Text(
              [v.organization, if (v.department != null) v.department].join('\n'),
              style: const TextStyle(color: Brand.inkSoft, height: 1.4),
            ),
          ),
        ]),
        if (v.noticeNumber != null) ...[
          const SizedBox(height: 6),
          Text('Notice no. ${v.noticeNumber}', style: const TextStyle(color: Brand.inkSoft, fontSize: 13)),
        ],
        const SizedBox(height: 16),
        _FactsGrid(facts: facts),
        const SizedBox(height: 12),
        if (v.description != null) ...[
          SectionCard(
            title: 'About this vacancy',
            icon: Icons.info_outline_rounded,
            child: Text(v.description!, style: const TextStyle(height: 1.5, color: Brand.ink)),
          ),
          const SizedBox(height: 12),
        ],
        if (eligibility.isNotEmpty || v.eligibleFields.isNotEmpty) ...[
          SectionCard(
            title: 'Eligibility',
            icon: Icons.verified_user_outlined,
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              BulletList(eligibility),
              if (v.eligibleFields.isNotEmpty) ...[
                const SizedBox(height: 4),
                Wrap(spacing: 6, runSpacing: 6, children: [
                  for (final f in v.eligibleFields) Pill(f, fg: Brand.ink, bg: Brand.sky50),
                ]),
              ],
            ]),
          ),
          const SizedBox(height: 12),
        ],
        if (v.quota.isNotEmpty) ...[
          SectionCard(
            title: 'Seats by category',
            icon: Icons.pie_chart_outline_rounded,
            child: Wrap(spacing: 8, runSpacing: 8, children: [
              for (final e in v.quota.entries)
                Pill('${_titleCase(e.key)}: ${e.value}', fg: Brand.ink, bg: Brand.sky50),
            ]),
          ),
          const SizedBox(height: 12),
        ],
        if (v.syllabusPoints.isNotEmpty) ...[
          SectionCard(
            title: 'Syllabus & papers',
            icon: Icons.menu_book_outlined,
            child: BulletList(v.syllabusPoints),
          ),
          const SizedBox(height: 12),
        ],
        if (timeline.isNotEmpty) ...[
          SectionCard(title: 'Timeline', icon: Icons.timeline_rounded, child: _Timeline(items: timeline)),
          const SizedBox(height: 12),
        ],
        if (v.instructions != null || v.documents.isNotEmpty) ...[
          SectionCard(
            title: 'How to apply',
            icon: Icons.assignment_outlined,
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (v.instructions != null)
                Text(v.instructions!, style: const TextStyle(height: 1.5, color: Brand.ink)),
              if (v.documents.isNotEmpty) ...[
                const SizedBox(height: 12),
                const Text('Documents needed',
                    style: TextStyle(fontWeight: FontWeight.w700, color: Brand.ink)),
                const SizedBox(height: 8),
                BulletList(v.documents),
              ],
            ]),
          ),
          const SizedBox(height: 12),
        ],
        _SourceNote(v: v),
      ],
    );
  }

  static String _titleCase(String s) => s.isEmpty ? s : s[0].toUpperCase() + s.substring(1);
}

class _FactsGrid extends StatelessWidget {
  const _FactsGrid({required this.facts});
  final List<(IconData, String, String)> facts;

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < facts.length; i += 2) {
      if (i > 0) rows.add(const SizedBox(height: 10));
      rows.add(IntrinsicHeight(
        child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Expanded(child: _tile(facts[i])),
          const SizedBox(width: 10),
          Expanded(child: i + 1 < facts.length ? _tile(facts[i + 1]) : const SizedBox.shrink()),
        ]),
      ));
    }
    return Column(children: rows);
  }

  Widget _tile((IconData, String, String) f) {
    final (icon, label, value) = f;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: Brand.border),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Icon(icon, size: 15, color: Brand.sky500),
          const SizedBox(width: 6),
          Text(label, style: const TextStyle(fontSize: 12, color: Brand.inkSoft)),
        ]),
        const SizedBox(height: 6),
        Text(value,
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontWeight: FontWeight.w600, color: Brand.ink, height: 1.3)),
      ]),
    );
  }
}

class _Timeline extends StatelessWidget {
  const _Timeline({required this.items});
  final List<(String, String?)> items;

  @override
  Widget build(BuildContext context) {
    final today = DateTime.now();
    return Column(children: [
      for (var i = 0; i < items.length; i++)
        IntrinsicHeight(
          child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            SizedBox(
              width: 22,
              child: Column(children: [
                Container(
                  margin: const EdgeInsets.only(top: 4),
                  width: 12,
                  height: 12,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: daysUntil(parseDay(items[i].$2)!, today: today) < 0 ? Brand.ink : Colors.white,
                    border: Border.all(color: Brand.ink, width: 2),
                  ),
                ),
                if (i < items.length - 1) Expanded(child: Container(width: 2, color: Brand.border)),
              ]),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(bottom: 14),
                child: Row(children: [
                  Expanded(child: Text(items[i].$1, style: const TextStyle(color: Brand.ink))),
                  Text(formatRaw(items[i].$2),
                      style: const TextStyle(fontWeight: FontWeight.w600, color: Brand.ink)),
                ]),
              ),
            ),
          ]),
        ),
    ]);
  }
}

class _SourceNote extends StatelessWidget {
  const _SourceNote({required this.v});
  final Vacancy v;

  @override
  Widget build(BuildContext context) {
    final parts = <String>[
      if (v.sourceName != null) 'Source: ${v.sourceName}',
      if (v.verifiedAt != null) 'Verified ${formatRaw(v.verifiedAt)}${v.verifiedBy != null ? ' by ${v.verifiedBy}' : ''}',
    ];
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(18)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Icon(Icons.shield_outlined, size: 18, color: Brand.inkSoft),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            [
              ...parts,
              'Always confirm details on the official notice before applying.',
            ].join('\n'),
            style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft, height: 1.45),
          ),
        ),
      ]),
    );
  }
}
