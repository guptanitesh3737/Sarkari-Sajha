import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';

import '../config.dart';
import '../models/json.dart';
import '../models/vacancy.dart';
import '../services/api.dart';
import '../utils/vacancy_role.dart';
import '../theme.dart';
import '../utils/dates.dart';
import '../widgets/common.dart';
import '../widgets/report_card.dart';
import '../widgets/vacancies_detail_parts.dart';
import '../widgets/vacancies_parts.dart';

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

  @override
  void initState() {
    super.initState();
    _v = widget.initial;
    _load();
    SavedVacancies.instance.load();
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
        title: const Text('Job details'),
        actions: [
          if (v != null) SaveVacancyButton(v, compact: true),
          if (v != null) IconButton(tooltip: 'Share', onPressed: _share, icon: const Icon(Icons.share_outlined)),
          const SizedBox(width: 4),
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
            child: SizedBox(
              height: 48,
              child: OutlinedButton.icon(
                onPressed: v.noticeUrl == null ? null : () => openUrl(context, v.noticeUrl),
                icon: const Icon(Icons.description_outlined, size: 18),
                label: const FittedBox(fit: BoxFit.scaleDown, child: Text('Notice')),
              ),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            flex: 2,
            child: SizedBox(
              height: 48,
              child: FilledButton.icon(
                style: closed || v.applyUrl == null ? null : FilledButton.styleFrom(backgroundColor: rcOrange),
                onPressed: closed || v.applyUrl == null ? null : _apply,
                icon: const Icon(Icons.open_in_new_rounded, size: 18),
                label: FittedBox(fit: BoxFit.scaleDown, child: Text(closed ? 'Applications closed' : 'Apply now')),
              ),
            ),
          ),
        ]),
      ),
    );
  }

  Widget _content(Vacancy v) {
    final status = v.statusOn();
    final closed = status == DeadlineStatus.closed;
    bool has(String? s) => s != null && !isPlaceholder(s);

    // Short, big facts for the picture tiles.
    final levelNo = v.level == null ? null : RegExp(r'Level\s*(\d+)', caseSensitive: false).firstMatch(v.level!)?.group(1);
    final ageRange = v.ageText == null ? null : RegExp(r'(\d+)\s*[–-]\s*(\d+)').firstMatch(v.ageText!);
    final exam = parseDay(v.examDate);
    final tiles = <KeyFact>[
      if (v.posts != null) KeyFact(Icons.event_seat_rounded, '${v.posts}', v.posts == 1 ? 'Seat' : 'Seats'),
      if (levelNo != null) KeyFact(Icons.stairs_rounded, levelNo, 'Level'),
      if (v.fee != null) KeyFact(Icons.payments_rounded, '${v.fee}', 'Fee (rupees)'),
      if (ageRange != null) KeyFact(Icons.cake_rounded, '${ageRange.group(1)}–${ageRange.group(2)}', 'Age (years)'),
      if (exam != null) KeyFact(Icons.edit_calendar_rounded, formatDay(exam), 'Exam day'),
    ];

    final more = <(IconData, String, String)>[
      if (has(v.salary)) (Icons.account_balance_wallet_outlined, 'Salary', v.salary!),
      if (v.level != null && levelNo == null) (Icons.stairs_outlined, 'Level', v.level!),
      if (v.level != null && levelNo != null && v.level!.trim().length > 10) (Icons.stairs_outlined, 'Level', v.level!),
      if (v.province != null || v.district != null)
        (Icons.place_outlined, 'Place', [v.district, v.province].whereType<String>().join(', ')),
      if (v.employmentType != null) (Icons.badge_outlined, 'Job type', v.employmentType!),
      if (v.noticeNumber != null) (Icons.tag_rounded, 'Notice number', v.noticeNumber!),
    ];

    final canApply = <TickItem>[
      if (has(v.qualification)) TickItem('I have studied ${v.qualification}', icon: Icons.school_outlined, detail: 'or higher'),
      if (has(v.requiredField)) TickItem('My subject fits', icon: Icons.menu_book_outlined, detail: v.requiredField),
      if (v.ageText != null) TickItem('My age is right', icon: Icons.cake_outlined, detail: v.ageText),
      if (has(v.experience)) TickItem('I have the experience', icon: Icons.work_outline_rounded, detail: v.experience),
      const TickItem('I am a Nepali citizen', icon: Icons.flag_outlined),
    ];

    final timeline = <(String, String?)>[
      ('Notice published', v.publishedAt),
      ('Applications open', v.startDate),
      ('Last date (normal fee)', v.deadlineRaw),
      ('Last date (double fee)', v.doubleFeeDeadline),
      ('Written exam', v.examDate),
    ].where((e) => parseDay(e.$2) != null).toList();

    final deadlineText = v.deadline == null ? 'Not announced' : formatDay(v.deadline, withYear: true);
    final steps = v.instructions != null && v.instructions!.trim().isNotEmpty
        ? splitSteps(v.instructions!)
        : <String>[
            'Read the official notice carefully.',
            'Check you meet every rule in "Can I apply?" above.',
            'Fill the form on the official website before $deadlineText${v.fee != null ? ' and pay the fee (Rs ${v.fee})' : ''}.',
          ];

    final (pose, line) = closed
        ? ('read', 'This one has closed. Save it and get ready for the next notice.')
        : switch (daysLeftOf(v)) {
            null => ('think', 'The last date is not out yet. Save it and check again.'),
            0 => ('cheer', 'Today is the last day! Apply now.'),
            final d when d <= 3 => ('cheer', 'Only $d ${d == 1 ? 'day' : 'days'} left. Apply soon!'),
            final d when d <= 7 => ('think', '$d days left. Get your documents ready.'),
            final d => ('wave', 'You have $d days. Check "Can I apply?" first.'),
          };

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 28),
      children: [
        // Hero: what job, from whom, and how long is left.
        RcPaper(
          padding: const EdgeInsets.fromLTRB(16, 22, 16, 18),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              RoleAvatar(vacancyRole(v), size: 84, dim: closed, animate: true),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Wrap(spacing: 6, runSpacing: 6, children: [
                    StatusChip(status),
                    if (v.category != null) Pill(v.category!, fg: Brand.inkSoft, bg: Brand.sky100),
                  ]),
                  const SizedBox(height: 8),
                  Text(v.title,
                      style: const TextStyle(
                          fontSize: 20, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.22, letterSpacing: -0.3)),
                  if (v.titleNp != null) ...[
                    const SizedBox(height: 3),
                    Text(v.titleNp!, style: const TextStyle(fontSize: 15, color: Brand.inkSoft)),
                  ],
                ]),
              ),
            ]),
            const SizedBox(height: 10),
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
            const SizedBox(height: 16),
            Row(children: [
              DeadlineRing(v),
              const SizedBox(width: 16),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('Last date', style: TextStyle(fontSize: 12.5, color: Brand.inkSoft, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text(deadlineText, style: rcBig(22)),
                  const SizedBox(height: 6),
                  Text(closesInWords(v),
                      style: TextStyle(fontWeight: FontWeight.w700, color: DeadlineTone.of(v).strong, fontSize: 13.5)),
                  if (parseDay(v.doubleFeeDeadline) != null && !closed) ...[
                    const SizedBox(height: 6),
                    Text('With double fee: ${formatRaw(v.doubleFeeDeadline)}',
                        style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft, height: 1.3)),
                  ],
                ]),
              ),
            ]),
            const SizedBox(height: 16),
            Coach(pose: pose, text: line),
          ]),
        ),
        if (tiles.isNotEmpty) ...[
          const SizedBox(height: 22),
          const RcHeading('Key facts'),
          KeyFactTiles(tiles),
        ],
        if (more.isNotEmpty) ...[
          const SizedBox(height: 10),
          DetailRows(more),
        ],
        const SizedBox(height: 22),
        const RcHeading('Can I apply?'),
        TickList(
          items: canApply,
          hint: 'Tick each one that is true for you',
          allDone: 'Yes! You can apply for this job.',
          footer: v.eligibleFields.isEmpty
              ? null
              : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('Subjects that are accepted',
                      style: TextStyle(fontSize: 12.5, color: Brand.inkSoft, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 6),
                  Wrap(spacing: 6, runSpacing: 6, children: [
                    for (final f in v.eligibleFields) Pill(f, fg: Brand.ink, bg: Brand.tileMint),
                  ]),
                ]),
        ),
        if (v.quota.isNotEmpty) ...[
          const SizedBox(height: 22),
          const RcHeading('Seats for each group'),
          QuotaBars(v.quota),
        ],
        if (timeline.isNotEmpty) ...[
          const SizedBox(height: 22),
          const RcHeading('Important dates'),
          DateTrail(timeline),
        ],
        const SizedBox(height: 22),
        const RcHeading('How to apply'),
        NumberedSteps(steps),
        if (v.documents.isNotEmpty) ...[
          const SizedBox(height: 22),
          const RcHeading('Documents to keep ready'),
          TickList(
            items: [for (final d in v.documents) TickItem(d)],
            hint: 'Tick what you have',
            allDone: 'All documents ready!',
          ),
        ],
        const SizedBox(height: 22),
        OfficialLinkCard(
          v: v,
          onApply: v.applyUrl == null ? null : _apply,
          onNotice: v.noticeUrl == null ? null : () => openUrl(context, v.noticeUrl),
        ),
        if (v.description != null) ...[
          const SizedBox(height: 22),
          const RcHeading('About this job'),
          ReadMoreText(v.description!),
        ],
        if (v.syllabusPoints.isNotEmpty) ...[
          const SizedBox(height: 22),
          const RcHeading('Syllabus & papers'),
          SectionCard(child: BulletList(v.syllabusPoints)),
        ],
        const SizedBox(height: 18),
        _SourceNote(v: v),
      ],
    );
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
