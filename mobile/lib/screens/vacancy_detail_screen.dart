import 'package:lucide_icons_flutter/lucide_icons.dart';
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
import '../widgets/sky.dart';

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
      backgroundColor: Brand.canvas,
      body: SkyBackground(
        child: SafeArea(
          bottom: false,
          child: v == null
              ? Column(children: [
                  _topRow(null),
                  Expanded(child: _error != null ? ErrorView(error: _error!, onRetry: _load) : const SkeletonList(count: 3)),
                ])
              : RefreshIndicator(onRefresh: _load, child: _content(v)),
        ),
      ),
    );
  }

  Widget _topRow(Vacancy? v) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
        child: Row(children: [
          const BackPill(label: 'All jobs', outlined: false),
          const Spacer(),
          if (v != null) RoundIconButton(icon: LucideIcons.share2, tooltip: 'Share', onTap: _share),
        ]),
      );

  Widget _content(Vacancy v) {
    final closed = v.statusOn() == DeadlineStatus.closed;
    final tone = DeadlineTone.of(v);
    bool has(String? s) => s != null && !isPlaceholder(s);
    final applyHref = v.applyUrl;
    final host = Uri.tryParse(applyHref ?? v.noticeUrl ?? '')?.host.replaceFirst('www.', '');

    // Key facts as picture tiles, like the website.
    final ageRange = v.ageText == null ? null : RegExp(r'(\d+)\s*[–-]\s*(\d+)').firstMatch(v.ageText!);
    final place = v.province == 'All Nepal' ? 'All Nepal' : (v.district ?? v.province);
    final pay = salaryShort(v.salary);
    final exam = parseDay(v.examDate);
    final tiles = <KeyFact>[
      KeyFact(LucideIcons.users, '${v.posts ?? 1}', (v.posts ?? 1) == 1 ? 'Seat' : 'Seats'),
      if (v.level != null) KeyFact(LucideIcons.layers, shortLevel(v.level!), 'Job level', hint: v.level!.length > 12 ? v.level : null),
      if (v.fee != null) KeyFact(LucideIcons.receipt, 'Rs ${v.fee}', 'Form fee'),
      if (ageRange != null) KeyFact(LucideIcons.cake, '${ageRange.group(1)}–${ageRange.group(2)}', 'Age (years)'),
      if (pay != null) KeyFact(LucideIcons.banknote, pay, 'Monthly pay'),
      if (place != null) KeyFact(LucideIcons.mapPin, place, 'Where'),
      if (exam != null) KeyFact(LucideIcons.calendarDays, formatDay(exam), 'Exam day'),
    ];

    final rules = <CheckRule>[
      if (has(v.qualification)) CheckRule(LucideIcons.graduationCap, 'Study', 'At least ${qualShort(v.qualification)}', detail: v.qualification),
      if (has(v.requiredField)) CheckRule(LucideIcons.bookOpen, 'Subject', v.requiredField!),
      if (v.ageText != null)
        CheckRule(LucideIcons.cake, 'Age',
            ageRange == null ? v.ageText! : '${ageRange.group(1)} to ${ageRange.group(2)} years old', detail: v.ageText),
      if (has(v.experience)) CheckRule(LucideIcons.briefcase, 'Experience', v.experience!),
      const CheckRule(LucideIcons.flag, 'Citizenship', 'Nepali citizen'),
    ];

    final steps = <StepItem>[
      StepItem(LucideIcons.globe, 'Open the official website',
          text: (host == null || host.isEmpty) ? null : host, tint: const Color(0xFFE3EEF9), color: const Color(0xFF2563A8)),
      const StepItem(LucideIcons.userPlus, 'Make an account or log in', tint: Color(0xFFFFE9F0), color: Color(0xFFBE185D)),
      StepItem(LucideIcons.penLine, 'Fill in the form',
          text: has(v.instructions) ? splitSteps(v.instructions!).join(' ') : null, tint: const Color(0xFFFBE5D8), color: const Color(0xFFC2410C)),
      StepItem(LucideIcons.upload, 'Upload your documents',
          text: v.documents.isNotEmpty ? 'See the list below' : null, tint: const Color(0xFFDFF1E1), color: const Color(0xFF12803F)),
      if ((v.fee ?? 0) > 0) StepItem(LucideIcons.wallet, 'Pay the fee: Rs ${v.fee}', tint: const Color(0xFFE3EEF9), color: const Color(0xFF2563A8)),
      const StepItem(LucideIcons.printer, 'Save the receipt, print the admit card later', tint: Color(0xFFFFE9F0), color: Color(0xFFBE185D)),
    ];

    final dates = <(String, DateTime?, bool)>[
      ('Notice published', parseDay(v.publishedAt), false),
      if (parseDay(v.startDate) != null) ('Applications open', parseDay(v.startDate), false),
      ('Last date to apply', v.deadline, true),
      if (parseDay(v.doubleFeeDeadline) != null) ('Last date (double fee)', parseDay(v.doubleFeeDeadline), false),
      ('Written exam', exam, false),
    ];

    final hand = closed
        ? 'This one is over. Save it to know about the next round.'
        : identical(tone, DeadlineTone.good)
            ? "You have time, but don't wait for the last day!"
            : 'Hurry — apply today!';

    final title = Fonts.display(25, weight: FontWeight.w700, height: 1.1, spacing: -0.6);
    return ListView(
      padding: const EdgeInsets.fromLTRB(0, 0, 0, 40),
      children: [
        _topRow(v),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            // HERO: what the job is, how long is left, and the official link.
            RcPaper(
              tape: const Color(0xFFFFD6A8),
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Wrap(spacing: 6, runSpacing: 6, children: [
                        if (v.category != null) _tag(v.category!),
                        _tag('Verified notice', icon: LucideIcons.shieldCheck, fg: const Color(0xFF047857), bg: const Color(0xFFECFDF5), border: null),
                        if (has(v.noticeNumber)) _tag('Notice No. ${v.noticeNumber}', fg: const Color(0xFF64748B), dashed: true),
                      ]),
                      const SizedBox(height: 10),
                      Text(v.title, style: title),
                      if (v.titleNp != null) ...[
                        const SizedBox(height: 4),
                        Text(v.titleNp!, style: const TextStyle(fontSize: 15, color: Color(0xFF475569))),
                      ],
                      const SizedBox(height: 6),
                      Text([v.organization, if (has(v.department)) v.department].join(', '),
                          style: const TextStyle(fontSize: 14.5, height: 1.4, color: Color(0xFF475569))),
                    ]),
                  ),
                  const SizedBox(width: 10),
                  Container(
                    width: 84,
                    height: 84,
                    decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 4)),
                    child: ClipOval(child: RoleAvatar(vacancyRole(v), size: 76, dim: closed, animate: true)),
                  ),
                ]),
                const SizedBox(height: 18),
                // Countdown + apply.
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(color: tone.soft.withValues(alpha: 0.85), borderRadius: BorderRadius.circular(22)),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    Row(children: [
                      DaysLeftBadge(v, large: true),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(deadlineLine(v), style: Fonts.display(19, color: closed ? Brand.ink : tone.strong, height: 1.15)),
                          const SizedBox(height: 4),
                          Text(hand, style: rcHand(size: 16, color: const Color(0xFF334155))),
                        ]),
                      ),
                    ]),
                    const SizedBox(height: 16),
                    if (closed)
                      Container(
                        height: 56,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: Brand.slate200, borderRadius: BorderRadius.circular(99)),
                        child: const Text('Applications closed',
                            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                      )
                    else if (applyHref != null)
                      PopButton(
                        label: 'Apply on official site',
                        icon: LucideIcons.externalLink,
                        color: const Color(0xFF12A150),
                        height: 56,
                        expand: true,
                        onTap: _apply,
                      ),
                    if (v.noticeUrl != null) ...[
                      const SizedBox(height: 8),
                      OutlinedButton.icon(
                        onPressed: () => openUrl(context, v.noticeUrl),
                        style: OutlinedButton.styleFrom(side: const BorderSide(color: Brand.slate200, width: 2)),
                        icon: const Icon(LucideIcons.fileText, size: 17),
                        label: const Text('Read the official notice'),
                      ),
                    ],
                  ]),
                ),
                const SizedBox(height: 14),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  SaveVacancyButton(v, round: false),
                  OutlinedButton.icon(
                    onPressed: _share,
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(44, 44),
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      side: const BorderSide(color: Brand.slate200, width: 2),
                    ),
                    icon: const Icon(LucideIcons.share2, size: 17),
                    label: const Text('Share'),
                  ),
                ]),
              ]),
            ),
            const SizedBox(height: 20),
            KeyFactTiles(tiles),
            const SizedBox(height: 20),
            PaperSection(
              title: 'Can I apply?',
              icon: LucideIcons.circleHelp,
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Coach(pose: closed ? 'read' : 'think', text: 'Check these things. If all are true for you, you can apply!', size: 76),
                const SizedBox(height: 16),
                CheckRules(rules),
                if (v.eligibleFields.isNotEmpty) ...[
                  const SizedBox(height: 14),
                  const Text('Subjects that are accepted',
                      style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  Wrap(spacing: 6, runSpacing: 6, children: [
                    for (final f in v.eligibleFields) FactChip(LucideIcons.bookOpen, f, bg: const Color(0xFFDFF1E1), iconColor: const Color(0xFF12803F)),
                  ]),
                ],
              ]),
            ),
            const SizedBox(height: 20),
            PaperSection(
              title: 'How to apply',
              icon: LucideIcons.penLine,
              iconColor: const Color(0xFF2563A8),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                NumberedSteps(steps),
                if (!closed && applyHref != null) ...[
                  const SizedBox(height: 16),
                  InkPill(label: 'Start on the official site', trailing: LucideIcons.externalLink, onTap: _apply),
                ],
              ]),
            ),
            if (v.documents.isNotEmpty) ...[
              const SizedBox(height: 20),
              PaperSection(child: DocChecklist(v.documents)),
            ],
            if (v.syllabusPoints.isNotEmpty) ...[
              const SizedBox(height: 20),
              PaperSection(
                title: 'What the exam asks',
                icon: LucideIcons.bookOpen,
                iconColor: const Color(0xFFBE185D),
                child: Column(children: [
                  for (final (i, pt) in v.syllabusPoints.indexed)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Container(
                          width: 28,
                          height: 28,
                          alignment: Alignment.center,
                          decoration: const BoxDecoration(color: Color(0xFFFFE9F0), shape: BoxShape.circle),
                          child: Text('${i + 1}',
                              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFFBE185D))),
                        ),
                        const SizedBox(width: 12),
                        Expanded(child: Text(pt, style: const TextStyle(fontSize: 14.5, height: 1.45, color: Color(0xFF1E293B)))),
                      ]),
                    ),
                ]),
              ),
            ],
            const SizedBox(height: 20),
            PaperSection(
              title: 'Important dates',
              icon: LucideIcons.calendarPlus,
              child: DateRows(dates, keyColor: tone.bright, closed: closed),
            ),
            if (v.quota.isNotEmpty) ...[
              const SizedBox(height: 20),
              PaperSection(
                title: 'Who gets the seats',
                icon: LucideIcons.users,
                iconColor: const Color(0xFF12803F),
                child: SeatSplit(v.quota),
              ),
            ],
            if (v.description != null) ...[
              const SizedBox(height: 20),
              PaperSection(
                title: 'About this job',
                icon: LucideIcons.info,
                iconColor: const Color(0xFF2563A8),
                child: ReadMoreText(v.description!),
              ),
            ],
            const SizedBox(height: 18),
            _SourceNote(v: v),
          ]),
        ),
      ],
    );
  }

  Widget _tag(String text, {IconData? icon, Color fg = const Color(0xFF334155), Color bg = Colors.white, Color? border = Brand.slate200, bool dashed = false}) =>
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: dashed ? Colors.transparent : bg,
          borderRadius: BorderRadius.circular(99),
          border: border == null ? null : Border.all(color: dashed ? Brand.slate300 : border, width: 1),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Icon(icon, size: 14, color: fg), const SizedBox(width: 4)],
          Flexible(
            child: Text(text, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: fg)),
          ),
        ]),
      );
}

class _SourceNote extends StatelessWidget {
  const _SourceNote({required this.v});
  final Vacancy v;

  @override
  Widget build(BuildContext context) {
    final src = v.sourceName ?? v.shortOrg ?? v.organization;
    final verified = v.verifiedAt == null ? '' : ' Verified ${formatRaw(v.verifiedAt)}${v.verifiedBy != null ? ' by ${v.verifiedBy}' : ''}.';
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Icon(LucideIcons.shieldCheck, size: 16, color: Color(0xFF059669)),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            'Source: $src.$verified SarkariSajha is not a government office. Always apply on the official website.',
            style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B), height: 1.5),
          ),
        ),
      ]),
    );
  }
}
