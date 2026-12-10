import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/user.dart';
import '../models/vacancy.dart';
import '../services/api.dart';
import '../services/profile_store.dart';
import '../theme.dart';
import '../utils/dates.dart';
import '../utils/match.dart';
import '../widgets/bubbles.dart';
import '../widgets/common.dart';
import '../widgets/report_card.dart';
import '../widgets/sign_in_gate.dart';
import '../widgets/sky.dart';
import '../widgets/vacancies_parts.dart';
import '../widgets/vacancy_card.dart';
import 'home_shell.dart';
import 'vacancy_detail_screen.dart';

enum MyJobsTab { saved, closing, forYou }

/// The website dashboard's job tabs: Saved, Closing soon and "For you".
class MyJobsScreen extends StatelessWidget {
  const MyJobsScreen({super.key, this.initial = MyJobsTab.saved});
  final MyJobsTab initial;

  @override
  Widget build(BuildContext context) => MembersOnly(
    title: tr('your saved jobs', 'तपाईंका सुरक्षित जागिर'),
    child: _MyJobs(initial: initial),
  );
}

class _MyJobs extends StatefulWidget {
  const _MyJobs({required this.initial});
  final MyJobsTab initial;

  @override
  State<_MyJobs> createState() => _MyJobsState();
}

class _Rec {
  _Rec(this.v, this.score, this.reasons);
  final Vacancy v;
  final int score;
  final List<String> reasons;
}

class _MyJobsState extends State<_MyJobs> {
  late MyJobsTab _tab = widget.initial;
  String _status = 'All';
  Object? _error;
  bool _loading = true;
  List<(String, String, Vacancy)> _saved = const []; // (application id, status, vacancy)
  List<Vacancy> _all = const [];

  static const _statuses = ['Bookmarked', 'Applied', 'Admit Card Issued', 'Exam Attended', 'Interview', 'Selected'];

  @override
  void initState() {
    super.initState();
    SavedVacancies.instance.addListener(_onSavedChanged);
    _load();
  }

  @override
  void dispose() {
    SavedVacancies.instance.removeListener(_onSavedChanged);
    super.dispose();
  }

  void _onSavedChanged() {
    // Un-saving from a card removes it from the list right away.
    if (!mounted) return;
    setState(() => _saved = _saved.where((e) => SavedVacancies.instance.isSaved(e.$3.id)).toList());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([Api.instance.applications(), Api.instance.allVacancies(), ProfileStore.instance.load()]);
      final apps = results[0] as List;
      final all = results[1] as List<Vacancy>;
      final byId = {for (final v in all) v.id: v};
      if (!mounted) return;
      setState(() {
        _all = all;
        _saved = [
          for (final a in apps)
            if (byId[a.vacancyId] != null) (a.id as String, a.status as String, byId[a.vacancyId]!),
        ];
      });
    } catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<Vacancy> get _closing {
    final list = _all.where((v) {
      if (v.statusOn() == DeadlineStatus.closed || v.deadline == null) return false;
      return daysUntil(v.deadline!) <= 30;
    }).toList()..sort((a, b) => a.deadline!.compareTo(b.deadline!));
    return list;
  }

  /// Website `getRecommendedVacanciesForUser`: open jobs scored 20–99, kept at 55+.
  List<_Rec> _recommend(UserProfile p) {
    const rank = {'SEE/SLC': 1, '+2 High School': 2, 'Bachelor Degree': 3, 'Master Degree': 4, 'MPhil/PhD': 5};
    final userRank = rank[p.qualificationLevel] ?? 3;
    final age = p.effectiveAge ?? 25;
    final field = (p.fieldOfStudy ?? '').toLowerCase();
    final out = <_Rec>[];
    for (final v in _all) {
      if (v.statusOn() == DeadlineStatus.closed) continue;
      var score = 50;
      final reasons = <String>[];
      final vq = v.qualification ?? 'Bachelor Degree';
      if (userRank >= (rank[vq] ?? 2)) {
        score += 20;
        reasons.add(tr('Meets the minimum study ($vq)', 'आवश्यक न्यूनतम योग्यता ($vq) पुगेको'));
      } else {
        score -= 30;
      }
      if (v.category != null && p.preferredCategories.contains(v.category)) {
        score += 15;
        reasons.add(tr('Your preferred sector (${v.category})', 'तपाईंको रोजाइको क्षेत्र (${v.category})'));
      }
      if (v.province == null || v.province == 'All Nepal' || v.province == p.province) {
        score += 10;
        reasons.add(
          v.province == p.province && p.province != null
              ? tr('In your home province (${p.province})', 'तपाईंको प्रदेश (${p.province})')
              : tr('Open to all of Nepal', 'देशभर खुला प्रतिस्पर्धा'),
        );
      }
      final req = (v.requiredField ?? '').toLowerCase();
      final pos = (v.position ?? '').toLowerCase();
      final title = v.title.toLowerCase();
      if (field.isNotEmpty &&
          (req.contains(field) ||
              pos.contains(field) ||
              title.contains(field) ||
              (field.contains('management') && RegExp('management|commerce|bba|bbs').hasMatch(req)) ||
              (field.contains('it') && RegExp('computer|it|software').hasMatch(req)) ||
              (field.contains('law') && RegExp('law|justice').hasMatch(req)))) {
        score += 15;
        reasons.add(tr('Fits what you studied', 'तपाईंको अध्ययन विषयसँग सम्बन्धित'));
      }
      if (age >= (v.minAge ?? 18) && age <= (v.maxAge ?? 35)) {
        score += 5;
      } else {
        score -= 25;
      }
      final s = score.clamp(20, 99);
      if (s >= 55) out.add(_Rec(v, s, reasons));
    }
    out.sort((a, b) => b.score - a.score);
    return out;
  }

  void _open(Vacancy v) => Navigator.of(context).push(
    MaterialPageRoute(
      builder: (_) => VacancyDetailScreen(idOrSlug: v.slug, initial: v),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final profile = ProfileStore.instance.profile;
    final saved = _saved.where((e) => _status == 'All' || e.$2 == _status).toList();
    final closing = _closing;
    final recs = profile == null || !canMatch(profile) ? null : _recommend(profile);
    final tabs = [
      (MyJobsTab.saved, tr('Saved', 'सुरक्षित'), _saved.length),
      (MyJobsTab.closing, tr('Closing soon', 'चाँडै सकिने'), closing.length),
      (MyJobsTab.forYou, tr('For you', 'तपाईंका लागि'), recs?.length ?? 0),
    ];

    final body = <Widget>[];
    if (_loading && _all.isEmpty) {
      body.add(const SkeletonList(count: 3));
    } else if (_error != null && _all.isEmpty) {
      body.add(
        RcPaper(
          tape: null,
          child: ErrorView(error: _error!, onRetry: _load),
        ),
      );
    } else {
      switch (_tab) {
        case MyJobsTab.saved:
          body.add(
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final st in ['All', ..._statuses])
                  BubbleChip(
                    st == 'All' ? tr('All', 'सबै') : _statusLabel(st),
                    selected: _status == st,
                    onTap: () => setState(() => _status = st),
                  ),
              ],
            ),
          );
          body.add(const SizedBox(height: 14));
          if (saved.isEmpty) {
            body.add(
              _empty(
                'sleep',
                tr('No saved jobs yet.', 'अहिलेसम्म कुनै जागिर सेभ गरिएको छैन।'),
                tr('Tap Save on a job to keep it here.', 'जागिरमा Save थिच्नुहोस्, यहाँ देखिन्छ।'),
                tr('Find jobs', 'जागिर खोज्नुहोस्'),
                () {
                  Navigator.of(context).popUntil((r) => r.isFirst);
                  HomeShell.goTo(context, HomeShell.vacancies);
                },
              ),
            );
          }
          for (final (id, st, v) in saved) {
            body.addAll([
              Padding(
                padding: const EdgeInsets.only(left: 6, bottom: 6),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Semantics(
                    button: true,
                    label: tr('Change status', 'अवस्था बदल्नुहोस्'),
                    child: GestureDetector(
                      onTap: () => _changeStatus(id, st),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Pill(_statusLabel(st), fg: Brand.ink, bg: Brand.sky100, icon: LucideIcons.bookmarkCheck),
                          const SizedBox(width: 4),
                          const Icon(LucideIcons.chevronDown, size: 16, color: Brand.inkSoft),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              VacancyCard(vacancy: v, onTap: () => _open(v), match: canMatch(profile) ? matchScore(v, profile!).score : null),
              const SizedBox(height: 14),
            ]);
          }
        case MyJobsTab.closing:
          if (closing.isEmpty) {
            body.add(_empty('think', tr('No open deadlines right now.', 'अहिले कुनै खुला अन्तिम मिति छैन।'), null, null, null));
          }
          for (final v in closing) {
            body.addAll([
              VacancyCard(vacancy: v, onTap: () => _open(v), match: canMatch(profile) ? matchScore(v, profile!).score : null),
              const SizedBox(height: 14),
            ]);
          }
        case MyJobsTab.forYou:
          if (recs == null) {
            body.add(
              _empty(
                'read',
                tr('Update your profile to get recommendations.', 'सिफारिसका लागि प्रोफाइल अपडेट गर्नुहोस्।'),
                tr('Add your study level, field and province on the Profile tab.', 'प्रोफाइलमा पढाइ, विषय र प्रदेश थप्नुहोस्।'),
                tr('Open profile', 'प्रोफाइल खोल्नुहोस्'),
                () {
                  Navigator.of(context).popUntil((r) => r.isFirst);
                  HomeShell.goTo(context, HomeShell.profile);
                },
              ),
            );
          } else if (recs.isEmpty) {
            body.add(
              _empty(
                'search',
                tr('No open job fits your profile right now.', 'अहिले तपाईंको प्रोफाइलसँग मिल्ने खुला जागिर छैन।'),
                tr('I check every day. Come back soon!', 'म हरेक दिन हेर्छु। छिट्टै फेरि आउनुहोस्!'),
                null,
                null,
              ),
            );
          }
          for (final r in recs ?? const <_Rec>[]) {
            body.addAll([
              if (r.reasons.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(left: 6, right: 6, bottom: 6),
                  child: Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      for (final reason in r.reasons)
                        Pill(reason, fg: const Color(0xFF047857), bg: const Color(0xFFECFDF5), icon: LucideIcons.check),
                    ],
                  ),
                ),
              VacancyCard(vacancy: r.v, onTap: () => _open(r.v), match: r.score),
              const SizedBox(height: 14),
            ]);
          }
      }
    }

    return Scaffold(
      backgroundColor: Brand.canvas,
      body: SkyBackground(
        child: SafeArea(
          bottom: false,
          child: RefreshIndicator(
            onRefresh: _load,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 40),
              children: [
                Align(
                  alignment: Alignment.centerLeft,
                  child: BackPill(label: tr('Back', 'पछाडि')),
                ),
                const SizedBox(height: 18),
                PageTitle(lead: tr('My', 'मेरा'), mark: tr('jobs', 'जागिर')),
                const SizedBox(height: 16),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      for (final (t, label, n) in tabs)
                        Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: InkPill(
                            label: _loading && _all.isEmpty ? label : '$label  ${trNum(n)}',
                            height: 42,
                            fontSize: 14,
                            color: _tab == t ? Brand.ink : Colors.white,
                            fg: _tab == t ? Colors.white : Brand.ink,
                            onTap: () => setState(() => _tab = t),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                ...body,
              ],
            ),
          ),
        ),
      ),
    );
  }

  /// Application tracker: move a saved job along (website ApplicationTracker).
  Future<void> _changeStatus(String id, String current) async {
    final picked = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  tr('Where are you with this job?', 'यो जागिरमा कहाँ पुग्नुभयो?'),
                  style: Fonts.display(18, weight: FontWeight.w600),
                ),
              ),
            ),
            for (final st in _statuses)
              ListTile(
                leading: Icon(st == current ? LucideIcons.circleCheck : LucideIcons.circle, color: st == current ? rcGood : Brand.inkSoft),
                title: Text(_statusLabel(st)),
                onTap: () => Navigator.pop(ctx, st),
              ),
          ],
        ),
      ),
    );
    if (picked == null || picked == current || !mounted) return;
    try {
      await Api.instance.updateApplication(id, {'status': picked});
      if (!mounted) return;
      setState(() => _saved = [for (final e in _saved) e.$1 == id ? (e.$1, picked, e.$3) : e]);
      showSnack(context, tr('Updated', 'अद्यावधिक भयो'));
    } catch (e) {
      if (mounted) showSnack(context, e.toString());
    }
  }

  static String _statusLabel(String s) => switch (s) {
    'Bookmarked' => tr('Saved', 'सुरक्षित'),
    'Applied' => tr('Applied', 'दरखास्त दिइएको'),
    'Admit Card Issued' => tr('Admit card', 'प्रवेशपत्र'),
    'Exam Attended' => tr('Exam given', 'परीक्षा दिइएको'),
    'Interview' => tr('Interview', 'अन्तर्वार्ता'),
    'Selected' => tr('Selected', 'छनोट'),
    _ => s,
  };

  Widget _empty(String pose, String title, String? sub, String? action, VoidCallback? onAction) => RcPaper(
    tape: null,
    padding: const EdgeInsets.fromLTRB(20, 26, 20, 24),
    child: Column(
      children: [
        Image.asset('assets/characters/$pose.png', width: 120, height: 120),
        const SizedBox(height: 8),
        RcSay(
          child: Column(
            children: [
              Text(title, textAlign: TextAlign.center, style: rcHand(size: 18)),
              if (sub != null) ...[
                const SizedBox(height: 4),
                Text(
                  sub,
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 13.5, color: Color(0xFF475569)),
                ),
              ],
            ],
          ),
        ),
        if (action != null && onAction != null) ...[const SizedBox(height: 18), InkPill(label: action, onTap: onAction)],
      ],
    ),
  );
}
