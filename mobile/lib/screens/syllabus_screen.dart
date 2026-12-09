import 'package:material_ui/material_ui.dart';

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
import 'quiz_exam_screen.dart';
import 'quiz_take_screen.dart';

class SyllabusScreen extends StatefulWidget {
  const SyllabusScreen({super.key});

  @override
  State<SyllabusScreen> createState() => _SyllabusScreenState();
}

class _SyllabusScreenState extends State<SyllabusScreen> {
  late Future<List<SyllabusPost>> _future = Api.instance.syllabus();
  String _query = '';

  @override
  void initState() {
    super.initState();
    SyllabusProgress.instance.ensureLoaded();
  }

  Future<void> _refresh() async {
    final f = Api.instance.syllabus();
    setState(() {
      _future = f;
    });
    await f.catchError((_) => <SyllabusPost>[]);
  }

  bool _matches(SyllabusPost p) {
    if (_query.isEmpty) return true;
    final q = _query.toLowerCase();
    return [p.name, p.shortName, p.code, p.level, p.organization].any((s) => (s ?? '').toLowerCase().contains(q)) ||
        [p.nameNp, p.shortNameNp].any((s) => (s ?? '').contains(_query));
  }

  Future<void> _open(SyllabusPost p, Color tint) async {
    if (!await ensureSignedIn(context, artAsset: p.imageAsset) || !mounted) return;
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => SyllabusDetailScreen(post: p, tint: tint)));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: FutureBuilder<List<SyllabusPost>>(
          future: _future,
          builder: (context, snap) {
            final loading = snap.connectionState != ConnectionState.done;
            final all = snap.data ?? const <SyllabusPost>[];
            // Keep each exam's tint stable while searching.
            final entries = [
              for (var i = 0; i < all.length; i++)
                if (_matches(all[i])) (all[i], examTint(i)),
            ];
            return RefreshIndicator(
              onRefresh: _refresh,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                children: [
                  const Text(
                    'Syllabus',
                    style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: Brand.ink, letterSpacing: -0.5),
                  ),
                  const SizedBox(height: 10),
                  const Coach(pose: 'read', text: 'Pick your exam. I will show you what to study.'),
                  const SizedBox(height: 16),
                  TextField(
                    onChanged: (s) => setState(() => _query = s.trim()),
                    decoration: const InputDecoration(
                      hintText: 'Search exams, e.g. Kharidar',
                      prefixIcon: Icon(Icons.search_rounded),
                    ),
                  ),
                  const SizedBox(height: 16),
                  if (loading)
                    for (var i = 0; i < 3; i++)
                      const Padding(
                        padding: EdgeInsets.only(bottom: 14),
                        child: SkeletonBox(height: 196, radius: Radii.card),
                      )
                  else if (snap.hasError)
                    ErrorView(error: snap.error!, onRetry: _refresh)
                  else if (entries.isEmpty)
                    MessageView(
                      icon: Icons.menu_book_outlined,
                      character: _query.isEmpty ? 'read' : 'search',
                      title: _query.isEmpty ? 'Syllabus coming soon' : 'No syllabus found',
                      message: _query.isEmpty
                          ? 'Verified syllabi are being added. Check back soon.'
                          : 'Try another exam name.',
                    )
                  else
                    ListenableBuilder(
                      listenable: SyllabusProgress.instance,
                      builder: (context, _) => _ExamList(entries: entries, onOpen: _open),
                    ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

/// One big card per row on phones; two per row on wide screens.
class _ExamList extends StatelessWidget {
  const _ExamList({required this.entries, required this.onOpen});
  final List<(SyllabusPost, Color)> entries;
  final void Function(SyllabusPost, Color) onOpen;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, c) {
      final cols = c.maxWidth >= 640 ? 2 : 1;
      const gap = 14.0;
      Widget card((SyllabusPost, Color) e) => SyllabusExamCard(post: e.$1, tint: e.$2, onTap: () => onOpen(e.$1, e.$2));
      if (cols == 1) {
        return Column(children: [
          for (final e in entries) Padding(padding: const EdgeInsets.only(bottom: gap), child: card(e)),
        ]);
      }
      return Column(children: [
        for (var r = 0; r < entries.length; r += cols)
          Padding(
            padding: const EdgeInsets.only(bottom: gap),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: card(entries[r])),
              const SizedBox(width: gap),
              Expanded(child: r + 1 < entries.length ? card(entries[r + 1]) : const SizedBox.shrink()),
            ]),
          ),
      ]);
    });
  }
}

class SyllabusDetailScreen extends StatelessWidget {
  const SyllabusDetailScreen({super.key, required this.post, this.tint = Brand.sky100});
  final SyllabusPost post;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    return MembersOnly(
      artAsset: post.imageAsset,
      title: post.title,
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
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => QuizExamScreen(exam: e, tint: widget.tint)));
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
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Brand.ink)),
            const SizedBox(height: 4),
            const Text('Pick a practice set', style: TextStyle(color: Brand.inkSoft)),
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
                      child: Row(children: [
                        Icon(
                          AttemptStore.instance.progressOf(s.id) != null
                              ? Icons.check_circle_rounded
                              : Icons.quiz_outlined,
                          color: AttemptStore.instance.progressOf(s.id) != null ? rcGood : Brand.ink,
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(shortSetTitle(s.title, s),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontWeight: FontWeight.w700, color: Brand.ink)),
                            if (s.totalQuestions > 0)
                              Text(sylPlural(s.totalQuestions, 'question'),
                                  style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft)),
                          ]),
                        ),
                        const Icon(Icons.chevron_right_rounded, color: Brand.inkSoft),
                      ]),
                    ),
                  ),
                ),
              ),
          ]),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.post;
    final tint = widget.tint;
    return Scaffold(
      appBar: AppBar(title: Text(p.title)),
      body: ListenableBuilder(
        listenable: SyllabusProgress.instance,
        builder: (context, _) => ListView(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
          children: [
            SyllabusHero(post: p, tint: tint, onPractise: _exam == null ? null : _openExam),
            if (p.stages.isNotEmpty) ...[
              const SizedBox(height: 18),
              const RcHeading('Steps to the job'),
              SyllabusStagePath(stages: p.stages),
            ],
            if (p.description != null || p.sourceUrl != null) ...[
              const SizedBox(height: 18),
              const RcHeading('About this exam'),
              SyllabusAboutCard(post: p),
            ],
            const SizedBox(height: 18),
            if (p.papers.isEmpty)
              const MessageView(
                icon: Icons.article_outlined,
                illustration: 'book',
                character: 'read',
                title: 'Papers not published yet',
              )
            else ...[
              RcHeading('Papers · ${p.papers.length}'),
              for (var i = 0; i < p.papers.length; i++) ...[
                SyllabusPaperCard(
                  post: p,
                  paperIndex: i,
                  tint: tint,
                  practiceFor: (ch) => _practiceFor(p.papers[i], ch),
                ),
                const SizedBox(height: 14),
              ],
            ],
            if (p.verifiedAt != null)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Icon(Icons.verified_outlined, size: 16, color: Brand.inkFaint),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      'Checked against the official syllabus on ${p.verifiedAt}. Always confirm with the commission before the exam.',
                      style: const TextStyle(color: Brand.inkFaint, fontSize: 12, height: 1.4),
                    ),
                  ),
                ]),
              ),
          ],
        ),
      ),
    );
  }
}
