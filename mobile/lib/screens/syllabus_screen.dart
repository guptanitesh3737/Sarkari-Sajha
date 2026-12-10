import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/quiz.dart';
import '../models/quiz_exam.dart';
import '../models/syllabus.dart';
import '../services/api.dart';
import '../services/attempts.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/exam_art.dart';
import '../widgets/report_card.dart';
import '../widgets/sign_in_gate.dart';
import '../widgets/syllabus_parts.dart';
import '../widgets/syllabus_progress.dart';
import '../widgets/sky.dart';
import 'home_shell.dart';
import 'quiz_exam_screen.dart';
import 'quiz_take_screen.dart';

class SyllabusScreen extends StatefulWidget {
  const SyllabusScreen({super.key});

  @override
  State<SyllabusScreen> createState() => _SyllabusScreenState();
}

class _SyllabusScreenState extends State<SyllabusScreen> {
  /// Saved copy first, then the server's (see [Api.watchSyllabus]).
  Stream<List<SyllabusPost>> _stream = Api.instance.watchSyllabus();
  String _query = '';

  @override
  void initState() {
    super.initState();
    SyllabusProgress.instance.ensureLoaded();
  }

  Future<void> _refresh() async {
    try {
      await Api.instance.syllabus(force: true);
    } catch (_) {
      // Offline: keep what is on screen (the stream below shows the error if there is nothing).
    }
    if (mounted) setState(() => _stream = Api.instance.watchSyllabus());
  }

  bool _matches(SyllabusPost p) {
    if (_query.isEmpty) return true;
    final q = _query.toLowerCase();
    return [p.name, p.shortName, p.code, p.level, p.organization].any((s) => (s ?? '').toLowerCase().contains(q)) ||
        [p.nameNp, p.shortNameNp].any((s) => (s ?? '').contains(_query));
  }

  Future<void> _open(SyllabusPost p, Color tint) async {
    if (!await ensureSignedIn(context, artAsset: p.imageAsset) || !mounted) return;
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => SyllabusDetailScreen(post: p, tint: tint),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            TopBar(trailing: AccountButton(onTap: () => HomeShell.goTo(context, HomeShell.profile))),
            Expanded(
              child: StreamBuilder<List<SyllabusPost>>(
                stream: _stream,
                builder: (context, snap) {
                  final loading = !snap.hasData && !snap.hasError;
                  final all = snap.data ?? const <SyllabusPost>[];
                  // Keep each exam's tint and rank stable while searching.
                  final entries = [
                    for (var i = 0; i < all.length; i++)
                      if (_matches(all[i])) (all[i], examTint(i), i + 1),
                  ];
                  final header = <Widget>[
                    const SizedBox(height: 12),
                    PageTitle(
                      lead: tr('Syllabus for the', 'पाठ्यक्रम:'),
                      mark: tr('top 10 exams', 'मुख्य १० परीक्षा'),
                      sub: tr(
                        'Official syllabi from PSC, TSC, Nepal Police and Nepal Rastra Bank — every paper, unit and topic, in English and Nepali.',
                        'लोक सेवा, शिक्षक सेवा, नेपाल प्रहरी र नेपाल राष्ट्र बैंकका आधिकारिक पाठ्यक्रम — हरेक प्रश्नपत्र, एकाइ र शीर्षक, अंग्रेजी र नेपालीमा।',
                      ),
                    ),
                    const SizedBox(height: 18),
                    _SearchPill(hint: tr('Search an exam…', 'परीक्षा खोज्नुहोस्…'), onChanged: (s) => setState(() => _query = s.trim())),
                    const SizedBox(height: 18),
                    RcSay(
                      child: Text(
                        tr(
                          'Pick your exam. I will show you what to study, paper by paper.',
                          'आफ्नो परीक्षा छान्नुहोस्। के पढ्ने, प्रश्नपत्र अनुसार देखाउँछु।',
                        ),
                        style: rcHand(size: 18),
                      ),
                    ),
                    const SizedBox(height: 22),
                  ];
                  Widget? state;
                  if (loading) {
                    state = Column(
                      children: [
                        for (var i = 0; i < 2; i++)
                          const Padding(padding: EdgeInsets.only(bottom: 20), child: SkeletonBox(height: 330, radius: 26)),
                      ],
                    );
                  } else if (snap.hasError) {
                    state = ErrorView(error: snap.error!, onRetry: _refresh);
                  } else if (entries.isEmpty) {
                    state = Padding(
                      padding: const EdgeInsets.symmetric(vertical: 24),
                      child: Column(
                        children: [
                          Image.asset('assets/characters/search.png', width: 110, height: 110),
                          const SizedBox(height: 6),
                          Text(
                            _query.isEmpty
                                ? tr('Syllabus coming soon', 'पाठ्यक्रम छिट्टै आउँदैछ')
                                : tr('No exam matches that search.', 'त्यो खोजसँग मिल्ने परीक्षा छैन।'),
                            textAlign: TextAlign.center,
                            style: rcHand(size: 19),
                          ),
                        ],
                      ),
                    );
                  }
                  return RefreshIndicator(
                    onRefresh: _refresh,
                    child: ListenableBuilder(
                      listenable: SyllabusProgress.instance,
                      builder: (context, _) => ListView.builder(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
                        itemCount: header.length + (state != null ? 1 : entries.length),
                        itemBuilder: (context, i) {
                          if (i < header.length) return header[i];
                          if (state != null) return state;
                          final e = entries[i - header.length];
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 22),
                            child: SyllabusExamCard(post: e.$1, tint: e.$2, rank: e.$3, onTap: () => _open(e.$1, e.$2)),
                          );
                        },
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// White rounded search pill (`searchBox` on the website).
class _SearchPill extends StatelessWidget {
  const _SearchPill({required this.hint, required this.onChanged});
  final String hint;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) => Container(
    height: 52,
    padding: const EdgeInsets.symmetric(horizontal: 18),
    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(99), boxShadow: floatShadow),
    child: Row(
      children: [
        const Icon(LucideIcons.search, size: 18, color: Color(0xFF94A3B8)),
        const SizedBox(width: 10),
        Expanded(
          child: TextField(
            onChanged: onChanged,
            textInputAction: TextInputAction.search,
            style: const TextStyle(fontSize: 15.5, color: Brand.ink),
            decoration: InputDecoration(
              hintText: hint,
              hintStyle: const TextStyle(color: Color(0xFF94A3B8)),
              filled: false,
              isCollapsed: true,
              border: InputBorder.none,
              enabledBorder: InputBorder.none,
              focusedBorder: InputBorder.none,
            ),
          ),
        ),
      ],
    ),
  );
}

class SyllabusDetailScreen extends StatelessWidget {
  const SyllabusDetailScreen({super.key, required this.post, this.tint = Brand.sky100});
  final SyllabusPost post;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    return MembersOnly(
      artAsset: post.imageAsset,
      title: tr('the full ${post.title} syllabus', '${post.title} को पूरा पाठ्यक्रम'),
      child: _SyllabusDetail(post: post, tint: tint),
    );
  }
}

class _SyllabusDetail extends StatefulWidget {
  const _SyllabusDetail({required this.post, required this.tint});
  final SyllabusPost post;
  final Color tint;

  @override
  State<_SyllabusDetail> createState() => _SyllabusDetailState();
}

class _SyllabusDetailState extends State<_SyllabusDetail> {
  /// This exam in the question bank (same slug), if it has one.
  QuizExam? _exam;

  /// Topic search inside this syllabus (website: "Search topics…").
  String _topicQuery = '';

  List<Widget> _topicResults(SyllabusPost p) {
    final q = _topicQuery.toLowerCase();
    bool hit(String? t) => t != null && t.toLowerCase().contains(q);
    final out = <Widget>[];
    for (final paper in p.papers) {
      for (final ch in paper.chapters) {
        final chHit = hit(ch.title) || hit(ch.titleNp);
        final topics = [
          for (final t in ch.topics)
            if (chHit || hit(t.title) || hit(t.titleNp) || t.keyPoints.any(hit)) t,
        ];
        if (!chHit && topics.isEmpty) continue;
        final practise = _practiceFor(paper, ch);
        out.add(
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: RcPaper(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    tr(paper.name, paper.nameNp ?? paper.name),
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Brand.inkSoft),
                  ),
                  const SizedBox(height: 2),
                  Text(tr(ch.title, ch.titleNp ?? ch.title), style: Fonts.display(17, weight: FontWeight.w600, height: 1.3)),
                  for (final t in topics.take(8)) ...[
                    const SizedBox(height: 6),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Padding(
                          padding: EdgeInsets.only(top: 6),
                          child: Icon(LucideIcons.dot, size: 14, color: Brand.inkSoft),
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            tr(t.title, t.titleNp ?? t.title),
                            style: const TextStyle(fontSize: 14, height: 1.4, color: Brand.ink),
                          ),
                        ),
                      ],
                    ),
                  ],
                  if (topics.length > 8)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text(
                        tr('+${topics.length - 8} more', '+${trNum(topics.length - 8)} थप'),
                        style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft),
                      ),
                    ),
                  if (practise != null) ...[
                    const SizedBox(height: 10),
                    InkPill(label: tr('Practise this', 'यसको अभ्यास'), icon: LucideIcons.play, height: 38, fontSize: 13, onTap: practise),
                  ],
                ],
              ),
            ),
          ),
        );
      }
    }
    if (out.isEmpty) {
      out.add(
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 20),
          child: Column(
            children: [
              Image.asset('assets/characters/search.png', width: 100, height: 100),
              const SizedBox(height: 6),
              Text(
                tr('No topic matches that search.', 'त्यो खोजसँग मिल्ने शीर्षक छैन।'),
                textAlign: TextAlign.center,
                style: rcHand(size: 18),
              ),
            ],
          ),
        ),
      );
    }
    return out;
  }

  @override
  void initState() {
    super.initState();
    SyllabusProgress.instance.ensureLoaded();
    AttemptStore.instance.ensureLoaded();
    _loadExam();
  }

  Future<void> _loadExam() async {
    try {
      final sets = await Api.instance.quizSets();
      final exams = QuizExam.group(sets).where((e) => e.slug == widget.post.slug);
      if (mounted && exams.isNotEmpty) setState(() => _exam = exams.first);
    } catch (_) {
      // Practice buttons simply stay hidden.
    }
  }

  void _openExam() {
    final e = _exam;
    if (e == null) return;
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => QuizExamScreen(exam: e, tint: widget.tint),
      ),
    );
  }

  Future<void> _openSet(String id) async {
    if (!await ensureSignedIn(context, artAsset: widget.post.imageAsset) || !mounted) return;
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => QuizTakeScreen.byId(id)));
  }

  /// Question-bank sets for one unit: the paper's subject sets named like the unit.
  List<QuizSet> _setsFor(SyllabusPaper paper, SyllabusChapter ch) {
    final e = _exam;
    if (e == null) return const [];
    final want = ch.title.trim().toLowerCase();
    final pid = paper.number == null ? null : 'p${paper.number}';
    final papers = e.papers.where((p) => pid == null || p.id == pid);
    bool named(QuizSet s) => (s.subjectName ?? '').trim().toLowerCase() == want;
    for (final p in papers) {
      final subjects = p.subjects.where(named).toList();
      if (subjects.isNotEmpty) return subjects;
    }
    for (final p in papers) {
      final topics = p.topics.where(named).toList();
      if (topics.isNotEmpty) return topics;
    }
    return const [];
  }

  VoidCallback? _practiceFor(SyllabusPaper paper, SyllabusChapter ch) {
    if (ch.practiceQuizSetId != null) return () => _openSet(ch.practiceQuizSetId!);
    final sets = _setsFor(paper, ch);
    if (sets.isEmpty) return null;
    if (sets.length == 1) return () => _openSet(sets.first.id);
    return () => _pickSet(ch.title, sets);
  }

  void _pickSet(String title, List<QuizSet> sets) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (sheet) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                title,
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Brand.ink),
              ),
              const SizedBox(height: 4),
              Text(tr('Pick a practice set', 'अभ्यास सेट छान्नुहोस्'), style: const TextStyle(color: Brand.inkSoft)),
              const SizedBox(height: 12),
              for (final s in sets)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Material(
                    color: Brand.sky50,
                    borderRadius: BorderRadius.circular(16),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: () {
                        Navigator.of(sheet).pop();
                        _openSet(s.id);
                      },
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        child: Row(
                          children: [
                            Icon(
                              AttemptStore.instance.progressOf(s.id) != null ? LucideIcons.circleCheck : LucideIcons.fileQuestion,
                              color: AttemptStore.instance.progressOf(s.id) != null ? rcGood : Brand.ink,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    shortSetTitle(s.title, s),
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontWeight: FontWeight.w700, color: Brand.ink),
                                  ),
                                  if (s.totalQuestions > 0)
                                    Text(
                                      sylPlural(s.totalQuestions, 'question'),
                                      style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft),
                                    ),
                                ],
                              ),
                            ),
                            const Icon(LucideIcons.chevronRight, color: Brand.inkSoft),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.post;
    final tint = widget.tint;
    return Scaffold(
      backgroundColor: Brand.canvas,
      body: SkyBackground(
        child: SafeArea(
          bottom: false,
          child: ListenableBuilder(
            listenable: SyllabusProgress.instance,
            builder: (context, _) {
              final (done, total) = SyllabusProgress.instance.countFor(p);
              final (pose, line) = done == 0
                  ? (
                      'read',
                      tr(
                        'Open a paper, pick a subject, then tick it when you have studied it.',
                        'प्रश्नपत्र खोल्नुहोस्, विषय छान्नुहोस्, पढिसकेपछि चिन्ह लगाउनुहोस्।',
                      ),
                    )
                  : done == total
                  ? ('cheer', tr('You studied all $total subjects. Well done!', 'तपाईंले सबै ${trNum(total)} विषय पढ्नुभयो। स्याबास!'))
                  : (
                      'cheer',
                      tr(
                        'You have studied $done of $total subjects. Keep going!',
                        '${trNum(total)} मध्ये ${trNum(done)} विषय पढ्नुभयो। जारी राख्नुहोस्!',
                      ),
                    );
              return ListView(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 40),
                children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: BackPill(label: tr('All exams', 'सबै परीक्षा')),
                  ),
                  const SizedBox(height: 22),
                  SyllabusHero(post: p, tint: tint, onPractise: _exam == null ? null : _openExam),
                  const SizedBox(height: 20),
                  Coach(pose: pose, text: line, size: 80),
                  if (p.stages.isNotEmpty) ...[const SizedBox(height: 20), SyllabusStagePath(stages: p.stages)],
                  const SizedBox(height: 24),
                  Padding(
                    padding: const EdgeInsets.only(left: 4, bottom: 14),
                    child: Text(
                      tr('Papers and what to study', 'प्रश्नपत्र र पढ्नुपर्ने विषय'),
                      style: Fonts.display(22, weight: FontWeight.w600),
                    ),
                  ),
                  if (p.papers.isNotEmpty) ...[
                    _SearchPill(hint: tr('Search topics…', 'शीर्षक खोज्नुहोस्…'), onChanged: (v) => setState(() => _topicQuery = v.trim())),
                    const SizedBox(height: 16),
                  ],
                  if (_topicQuery.isNotEmpty)
                    ..._topicResults(p)
                  else if (p.papers.isEmpty)
                    MessageView(
                      icon: LucideIcons.newspaper,
                      illustration: 'book',
                      character: 'read',
                      title: tr('Papers not published yet', 'प्रश्नपत्र अझै प्रकाशित भएका छैनन्'),
                    )
                  else
                    for (var i = 0; i < p.papers.length; i++) ...[
                      SyllabusPaperCard(
                        post: p,
                        paperIndex: i,
                        tint: tint,
                        initiallyOpen: i == 0,
                        practiceFor: (ch) => _practiceFor(p.papers[i], ch),
                      ),
                      const SizedBox(height: 16),
                    ],
                  if (p.verifiedAt != null)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(4, 4, 4, 0),
                      child: Text(
                        tr(
                          'Checked against the official syllabus on ${p.verifiedAt}. Always confirm with the commission before the exam.',
                          '${p.verifiedAt} मा आधिकारिक पाठ्यक्रमसँग भिडाइएको। परीक्षाअघि आयोगसँग पुष्टि गर्नुहोस्।',
                        ),
                        style: const TextStyle(color: Brand.slate400, fontSize: 12, height: 1.45),
                      ),
                    ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
