import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';

import '../config.dart';
import '../i18n.dart';
import '../models/json.dart';
import '../models/vacancy.dart';
import '../services/api.dart';
import '../services/auth.dart';
import '../services/profile_store.dart';
import '../utils/match.dart';
import '../utils/vacancy_role.dart';
import '../theme.dart';
import '../utils/dates.dart';
import '../widgets/common.dart';
import '../widgets/report_card.dart';
import '../widgets/report_sheet.dart';
import '../widgets/sign_in_gate.dart';
import '../widgets/vacancies_detail_parts.dart';
import '../widgets/vacancies_parts.dart';
import '../widgets/sky.dart';
import 'home_shell.dart';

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
    ProfileStore.instance.load();
  }

  /// Saved copy first (opened offline or from a push), then the server's.
  Future<void> _load({bool force = false}) async {
    setState(() => _error = null);
    try {
      await for (final v in Api.instance.watchVacancy(widget.idOrSlug, force: force)) {
        if (mounted) setState(() => _v = v);
      }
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

  /// "Remind me": a Google Calendar event on the last day, like the website.
  void _remind() {
    final v = _v;
    if (v == null) return;
    final title = Uri.encodeComponent('Deadline: ${v.title} (${v.displayOrg})');
    final details = Uri.encodeComponent('Official link: ${v.applyUrl ?? AppConfig.vacancyUrl(v.slug)}');
    final d = v.deadline;
    String two(int n) => n.toString().padLeft(2, '0');
    final day = d == null ? null : '${d.year}${two(d.month)}${two(d.day)}';
    final dates = day == null ? '' : '&dates=${day}T090000Z/${day}T170000Z';
    openUrl(context, 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=$title&details=$details$dates');
  }

  Future<void> _checkForMe() async {
    if (!await ensureSignedIn(context) || !mounted) return;
    ProfileStore.instance.load(force: true);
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
              : ListenableBuilder(
                  listenable: Listenable.merge([ProfileStore.instance, AuthService.instance]),
                  builder: (context, _) => RefreshIndicator(onRefresh: () => _load(force: true), child: _content(v)),
                ),
        ),
      ),
    );
  }

  Widget _topRow(Vacancy? v) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
        child: Row(children: [
          BackPill(label: tr('All jobs', 'सबै जागिर'), outlined: false),
          const Spacer(),
          if (v != null) RoundIconButton(icon: LucideIcons.share2, tooltip: tr('Share', 'सेयर'), onTap: _share),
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
      KeyFact(LucideIcons.users, trNum(v.posts ?? 1), (v.posts ?? 1) == 1 ? tr('Seat', 'पद') : tr('Seats', 'पद संख्या')),
      if (v.level != null) KeyFact(LucideIcons.layers, shortLevel(v.level!), tr('Job level', 'तह'), hint: v.level!.length > 12 ? v.level : null),
      if (v.fee != null) KeyFact(LucideIcons.receipt, tr('Rs ${v.fee}', 'रु ${trNum(v.fee!)}'), tr('Form fee', 'दस्तुर')),
      if (ageRange != null) KeyFact(LucideIcons.cake, trNum('${ageRange.group(1)}–${ageRange.group(2)}'), tr('Age (years)', 'उमेर (वर्ष)')),
      if (pay != null) KeyFact(LucideIcons.banknote, pay, tr('Monthly pay', 'मासिक तलब')),
      if (place != null) KeyFact(LucideIcons.mapPin, place == 'All Nepal' ? tr('All Nepal', 'सबै नेपाल') : place, tr('Where', 'कहाँ')),
      if (exam != null) KeyFact(LucideIcons.calendarDays, formatDay(exam), tr('Exam day', 'परीक्षा दिन')),
    ];

    // Ticks/crosses against the signed-in user's profile, like the website.
    final profile = ProfileStore.instance.profile;
    final m = canMatch(profile) ? matchScore(v, profile!) : null;
    final provinceRule = v.province != null && v.province != 'All Nepal';
    final rules = <CheckRule>[
      if (has(v.qualification))
        CheckRule(LucideIcons.graduationCap, tr('Study', 'पढाइ'), tr('At least ${qualShort(v.qualification)}', 'कम्तीमा ${qualShort(v.qualification)}'),
            detail: v.qualification, ok: m?.qualOk),
      if (has(v.requiredField)) CheckRule(LucideIcons.bookOpen, tr('Subject', 'विषय'), v.requiredField!, ok: m?.fieldOk),
      if (v.ageText != null)
        CheckRule(LucideIcons.cake, tr('Age', 'उमेर'),
            ageRange == null
                ? v.ageText!
                : tr('${ageRange.group(1)} to ${ageRange.group(2)} years old', '${trNum(ageRange.group(1)!)} देखि ${trNum(ageRange.group(2)!)} वर्ष'),
            detail: v.ageText,
            ok: m?.ageOk),
      if (provinceRule) CheckRule(LucideIcons.mapPin, tr('Province', 'प्रदेश'), tr('For ${v.province}', '${v.province} का लागि'), ok: m?.provOk),
      if (has(v.experience)) CheckRule(LucideIcons.briefcase, tr('Experience', 'अनुभव'), v.experience!),
      CheckRule(LucideIcons.flag, tr('Citizenship', 'नागरिकता'), tr('Nepali citizen', 'नेपाली नागरिक')),
    ];
    final failed = rules.where((r) => r.ok == false).map((r) => r.label).toList();
    final (verdictPose, verdict) = m == null
        ? (closed ? 'read' : 'think', tr('Check these things. If all are true for you, you can apply!', 'यी कुरा जाँच्नुहोस्। सबै मिले भने तपाईं दरखास्त दिन सक्नुहुन्छ!'))
        : failed.isEmpty
            ? ('cheer', tr('Yes! Your profile fits this job.', 'हो! तपाईंको प्रोफाइल यो जागिरसँग मिल्छ।'))
            : ('read', tr('Careful: your ${failed.map((f) => f.toLowerCase()).join(' and ')} may not fit.', 'ध्यान दिनुहोस्: तपाईंको ${failed.join(' र ')} नमिल्न सक्छ।'));

    final steps = <StepItem>[
      StepItem(LucideIcons.globe, tr('Open the official website', 'आधिकारिक वेबसाइट खोल्नुहोस्'),
          text: (host == null || host.isEmpty) ? null : host, tint: const Color(0xFFE3EEF9), color: const Color(0xFF2563A8)),
      StepItem(LucideIcons.userPlus, tr('Make an account or log in', 'खाता बनाउनुहोस् वा लग इन गर्नुहोस्'),
          tint: const Color(0xFFFFE9F0), color: const Color(0xFFBE185D)),
      StepItem(LucideIcons.penLine, tr('Fill in the form', 'फारम भर्नुहोस्'),
          text: has(v.instructions) ? splitSteps(v.instructions!).join(' ') : null, tint: const Color(0xFFFBE5D8), color: const Color(0xFFC2410C)),
      StepItem(LucideIcons.upload, tr('Upload your documents', 'कागजात अपलोड गर्नुहोस्'),
          text: v.documents.isNotEmpty ? tr('See the list below', 'तलको सूची हेर्नुहोस्') : null,
          tint: const Color(0xFFDFF1E1),
          color: const Color(0xFF12803F)),
      if ((v.fee ?? 0) > 0)
        StepItem(LucideIcons.wallet, tr('Pay the fee: Rs ${v.fee}', 'दस्तुर तिर्नुहोस्: रु ${trNum(v.fee!)}'),
            tint: const Color(0xFFE3EEF9), color: const Color(0xFF2563A8)),
      StepItem(LucideIcons.printer, tr('Save the receipt, print the admit card later', 'रसिद राख्नुहोस्, पछि प्रवेशपत्र प्रिन्ट गर्नुहोस्'),
          tint: const Color(0xFFFFE9F0), color: const Color(0xFFBE185D)),
    ];

    final dates = <(String, DateTime?, bool)>[
      (tr('Notice published', 'सूचना प्रकाशित'), parseDay(v.publishedAt), false),
      if (parseDay(v.startDate) != null) (tr('Applications open', 'दरखास्त खुल्ने'), parseDay(v.startDate), false),
      (tr('Last date to apply', 'दरखास्त दिने अन्तिम मिति'), v.deadline, true),
      if (parseDay(v.doubleFeeDeadline) != null) (tr('Last date (double fee)', 'अन्तिम मिति (दोब्बर दस्तुर)'), parseDay(v.doubleFeeDeadline), false),
      (tr('Written exam', 'लिखित परीक्षा'), exam, false),
    ];

    final hand = closed
        ? tr('This one is over. Save it to know about the next round.', 'यो सकियो। अर्को पटकका लागि सेभ गर्नुहोस्।')
        : identical(tone, DeadlineTone.good)
            ? tr("You have time, but don't wait for the last day!", 'समय छ, तर अन्तिम दिन नपर्खनुहोस्!')
            : tr('Hurry — apply today!', 'छिटो गर्नुहोस् — आजै दरखास्त दिनुहोस्!');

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
                        _tag(tr('Verified notice', 'प्रमाणित सूचना'), icon: LucideIcons.shieldCheck, fg: const Color(0xFF047857), bg: const Color(0xFFECFDF5), border: null),
                        if (has(v.noticeNumber)) _tag('${tr('Notice No.', 'विज्ञापन नं.')} ${v.noticeNumber}', fg: const Color(0xFF64748B), dashed: true),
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
                        child: Text(tr('Applications closed', 'दरखास्त बन्द भयो'),
                            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                      )
                    else if (applyHref != null)
                      PopButton(
                        label: tr('Apply on official site', 'आधिकारिक साइटमा दरखास्त'),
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
                        label: Text(tr('Read the official notice', 'आधिकारिक सूचना पढ्नुहोस्')),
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
                    label: Text(tr('Share', 'सेयर')),
                  ),
                  if (!closed && v.deadline != null)
                    OutlinedButton.icon(
                      onPressed: _remind,
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(44, 44),
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        side: const BorderSide(color: Brand.slate200, width: 2),
                      ),
                      icon: const Icon(LucideIcons.calendarPlus, size: 17),
                      label: Text(tr('Remind me', 'सम्झाउनुहोस्')),
                    ),
                  OutlinedButton.icon(
                    onPressed: () => showReportSheet(context, v),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(44, 44),
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      foregroundColor: const Color(0xFFBE123C),
                      side: const BorderSide(color: Brand.slate200, width: 2),
                    ),
                    icon: const Icon(LucideIcons.flag, size: 17),
                    label: Text(tr('Report a mistake', 'गल्ती रिपोर्ट')),
                  ),
                ]),
              ]),
            ),
            const SizedBox(height: 20),
            KeyFactTiles(tiles),
            const SizedBox(height: 20),
            PaperSection(
              title: tr('Can I apply?', 'के म दरखास्त दिन सक्छु?'),
              icon: LucideIcons.circleHelp,
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(crossAxisAlignment: CrossAxisAlignment.center, children: [
                  Expanded(
                    child: Coach(
                      pose: verdictPose,
                      text: verdict,
                      size: 76,
                      action: m == null && !AuthService.instance.isSignedIn
                          ? GestureDetector(
                              onTap: _checkForMe,
                              child: Text(tr('Sign in and I will check for you →', 'साइन इन गर्नुहोस्, म जाँचिदिन्छु →'),
                                  style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Color(0xFF0369A1))),
                            )
                          : null,
                    ),
                  ),
                  if (m != null) ...[
                    const SizedBox(width: 8),
                    SketchRing(
                      value: m.score,
                      size: 84,
                      stroke: 8,
                      child: Column(mainAxisSize: MainAxisSize.min, children: [
                        Text('${trNum(m.score)}%', style: rcBig(20)),
                        Text(tr('match', 'मिलान'), style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B))),
                      ]),
                    ),
                  ],
                ]),
                const SizedBox(height: 16),
                CheckRules(rules, key: ValueKey(m?.score)),
                if (v.eligibleFields.isNotEmpty) ...[
                  const SizedBox(height: 14),
                  Text(tr('Subjects that are accepted', 'मान्य विषयहरू'),
                      style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  Wrap(spacing: 6, runSpacing: 6, children: [
                    for (final f in v.eligibleFields) FactChip(LucideIcons.bookOpen, f, bg: const Color(0xFFDFF1E1), iconColor: const Color(0xFF12803F)),
                  ]),
                ],
              ]),
            ),
            const SizedBox(height: 20),
            PaperSection(
              title: tr('How to apply', 'कसरी दरखास्त दिने'),
              icon: LucideIcons.penLine,
              iconColor: const Color(0xFF2563A8),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                NumberedSteps(steps),
                if (!closed && applyHref != null) ...[
                  const SizedBox(height: 16),
                  InkPill(label: tr('Start on the official site', 'आधिकारिक साइटमा सुरु गर्नुहोस्'), trailing: LucideIcons.externalLink, onTap: _apply),
                ],
              ]),
            ),
            if (v.documents.isNotEmpty) ...[
              const SizedBox(height: 20),
              PaperSection(child: DocChecklist(v.documents, storageKey: 'docs_ready_${v.id}')),
            ],
            if (v.syllabusPoints.isNotEmpty) ...[
              const SizedBox(height: 20),
              PaperSection(
                title: tr('What the exam asks', 'परीक्षामा के सोधिन्छ'),
                icon: LucideIcons.bookOpen,
                iconColor: const Color(0xFFBE185D),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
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
                  const SizedBox(height: 8),
                  InkPill(
                    label: tr('Open syllabus', 'पाठ्यक्रम हेर्नुहोस्'),
                    trailing: LucideIcons.arrowRight,
                    height: 44,
                    fontSize: 14,
                    onTap: () {
                      Navigator.of(context).popUntil((r) => r.isFirst);
                      HomeShell.goTo(context, HomeShell.syllabus);
                    },
                  ),
                ]),
              ),
            ],
            const SizedBox(height: 20),
            PaperSection(
              title: tr('Important dates', 'मुख्य मितिहरू'),
              icon: LucideIcons.calendarPlus,
              child: DateRows(dates, keyColor: tone.bright, closed: closed),
            ),
            if (v.quota.isNotEmpty) ...[
              const SizedBox(height: 20),
              PaperSection(
                title: tr('Who gets the seats', 'पद कसका लागि'),
                icon: LucideIcons.users,
                iconColor: const Color(0xFF12803F),
                child: SeatSplit(v.quota),
              ),
            ],
            if (v.description != null) ...[
              const SizedBox(height: 20),
              PaperSection(
                title: tr('About this job', 'यो जागिरबारे'),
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
    final verified = v.verifiedAt == null
        ? ''
        : tr(' Verified ${formatRaw(v.verifiedAt)}${v.verifiedBy != null ? ' by ${v.verifiedBy}' : ''}.', ' ${formatRaw(v.verifiedAt)} मा प्रमाणित।');
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Icon(LucideIcons.shieldCheck, size: 16, color: Color(0xFF059669)),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            tr('Source: $src.$verified SarkariSajha is not a government office. Always apply on the official website.',
                'स्रोत: $src।$verified सरकारी साझा सरकारी कार्यालय होइन। सधैं आधिकारिक वेबसाइटमा दरखास्त दिनुहोस्।'),
            style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B), height: 1.5),
          ),
        ),
      ]),
    );
  }
}
