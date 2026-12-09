import 'package:material_ui/material_ui.dart';

import '../models/syllabus.dart';
import '../services/api.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'quiz_take_screen.dart';

class SyllabusScreen extends StatefulWidget {
  const SyllabusScreen({super.key});

  @override
  State<SyllabusScreen> createState() => _SyllabusScreenState();
}

class _SyllabusScreenState extends State<SyllabusScreen> {
  late Future<List<SyllabusPost>> _future = Api.instance.syllabus();
  String _query = '';

  Future<void> _refresh() async {
    final f = Api.instance.syllabus();
    setState(() => _future = f);
    await f.catchError((_) => <SyllabusPost>[]);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Syllabus')),
      body: FutureBuilder<List<SyllabusPost>>(
        future: _future,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) return const SkeletonList(count: 4);
          if (snap.hasError) return ErrorView(error: snap.error!, onRetry: _refresh);
          final q = _query.toLowerCase();
          final list = (snap.data ?? const [])
              .where((p) =>
                  q.isEmpty ||
                  p.name.toLowerCase().contains(q) ||
                  (p.nameNp ?? '').contains(_query) ||
                  (p.code ?? '').toLowerCase().contains(q) ||
                  (p.level ?? '').toLowerCase().contains(q))
              .toList();
          return RefreshIndicator(
            onRefresh: _refresh,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
              children: [
                TextField(
                  onChanged: (s) => setState(() => _query = s.trim()),
                  decoration: const InputDecoration(
                    hintText: 'Search posts, e.g. Kharidar',
                    prefixIcon: Icon(Icons.search_rounded),
                  ),
                ),
                const SizedBox(height: 12),
                if (list.isEmpty)
                  MessageView(
                    icon: Icons.menu_book_outlined,
                    character: 'read',
                    title: _query.isEmpty ? 'Syllabus coming soon' : 'No syllabus found',
                    message: _query.isEmpty
                        ? 'Verified syllabi are being added. Check back soon.'
                        : 'Try another post name or code.',
                  ),
                for (final p in list) ...[
                  _PostCard(post: p),
                  const SizedBox(height: 12),
                ],
              ],
            ),
          );
        },
      ),
    );
  }
}

class _PostCard extends StatelessWidget {
  const _PostCard({required this.post});
  final SyllabusPost post;

  @override
  Widget build(BuildContext context) {
    final p = post;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => SyllabusDetailScreen(post: p))),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(color: Brand.sky100, borderRadius: BorderRadius.circular(16)),
              child: const Icon(Icons.menu_book_rounded, color: Brand.ink),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(p.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Brand.ink)),
                if (p.level != null)
                  Text(p.level!,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Brand.inkSoft, fontSize: 13)),
                const SizedBox(height: 6),
                Text(
                  [
                    '${p.papers.length} ${p.papers.length == 1 ? 'paper' : 'papers'}',
                    if (p.totalMarks > 0) '${p.totalMarks} marks',
                    if (p.code != null) p.code!,
                  ].join(' · '),
                  style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5),
                ),
              ]),
            ),
            const Icon(Icons.chevron_right_rounded, color: Brand.inkSoft),
          ]),
        ),
      ),
    );
  }
}

class SyllabusDetailScreen extends StatelessWidget {
  const SyllabusDetailScreen({super.key, required this.post});
  final SyllabusPost post;

  @override
  Widget build(BuildContext context) {
    final p = post;
    return Scaffold(
      appBar: AppBar(title: Text(p.name)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          if (p.nameNp != null)
            Text(p.nameNp!, style: const TextStyle(fontSize: 15, color: Brand.inkSoft)),
          const SizedBox(height: 8),
          Wrap(spacing: 8, runSpacing: 8, children: [
            if (p.level != null) Pill(p.level!, fg: Brand.ink, bg: Brand.sky100),
            if (p.service != null) Pill(p.service!, fg: Brand.inkSoft, bg: Colors.white),
          ]),
          if (p.description != null) ...[
            const SizedBox(height: 12),
            Text(p.description!, style: const TextStyle(height: 1.5, color: Brand.ink)),
          ],
          if (p.organization != null) ...[
            const SizedBox(height: 8),
            Text(p.organization!, style: const TextStyle(color: Brand.inkSoft, fontSize: 13)),
          ],
          if (p.stages.isNotEmpty) ...[
            const SizedBox(height: 14),
            const Text('EXAM STAGES',
                style: TextStyle(fontSize: 11.5, letterSpacing: 1, fontWeight: FontWeight.w700, color: Brand.sky500)),
            const SizedBox(height: 6),
            for (var i = 0; i < p.stages.length; i++)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Container(
                    width: 22,
                    height: 22,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(color: Brand.ink, shape: BoxShape.circle),
                    child: Text('${i + 1}', style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700)),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      p.stages[i].fullMarks != null ? '${p.stages[i].name} · ${p.stages[i].fullMarks} marks' : p.stages[i].name,
                      style: const TextStyle(color: Brand.ink, fontSize: 13.5, height: 1.4),
                    ),
                  ),
                ]),
              ),
          ],
          if (p.sourceUrl != null) ...[
            const SizedBox(height: 4),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                style: TextButton.styleFrom(padding: EdgeInsets.zero),
                onPressed: () => openUrl(context, p.sourceUrl),
                icon: const Icon(Icons.verified_outlined, size: 18, color: Color(0xFF059669)),
                label: Text(p.sourceName ?? 'Official syllabus', textAlign: TextAlign.left),
              ),
            ),
          ],
          const SizedBox(height: 16),
          if (p.papers.isEmpty)
            const MessageView(icon: Icons.article_outlined, illustration: 'book', character: 'read', title: 'Papers not published yet'),
          for (final paper in p.papers) ...[
            _PaperCard(paper: paper),
            const SizedBox(height: 12),
          ],
          if (p.verifiedAt != null)
            Text('Checked against the official syllabus on ${p.verifiedAt}. Always confirm with the commission before the exam.',
                style: const TextStyle(color: Brand.inkFaint, fontSize: 12)),
        ],
      ),
    );
  }
}

class _PaperCard extends StatelessWidget {
  const _PaperCard({required this.paper});
  final SyllabusPaper paper;

  @override
  Widget build(BuildContext context) {
    final pp = paper;
    final meta = [
      if (pp.typeLabel.isNotEmpty) pp.typeLabel,
      if (pp.fullMarks != null) '${pp.fullMarks} marks',
      if (pp.passMarks != null) 'pass ${pp.passMarks}',
      if (pp.minutes != null) '${pp.minutes} min',
    ];
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (pp.number != null)
            Text('PAPER ${pp.number}',
                style: const TextStyle(fontSize: 11.5, letterSpacing: 1, fontWeight: FontWeight.w700, color: Brand.sky500)),
          const SizedBox(height: 4),
          Text(pp.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Brand.ink)),
          if (meta.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(meta.join(' · '), style: const TextStyle(color: Brand.inkSoft, fontSize: 13)),
          ],
          if (pp.pattern != null) ...[
            const SizedBox(height: 8),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(12)),
              child: Text('Question pattern: ${pp.pattern}', style: const TextStyle(color: Brand.inkSoft, fontSize: 13, height: 1.4)),
            ),
          ],
          if (pp.chapters.isNotEmpty) const SizedBox(height: 8),
          for (final ch in pp.chapters)
            Theme(
              data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                tilePadding: EdgeInsets.zero,
                childrenPadding: const EdgeInsets.only(bottom: 8),
                expandedCrossAxisAlignment: CrossAxisAlignment.start,
                title: Text(
                  '${ch.number != null ? '${ch.number}. ' : ''}${ch.title}',
                  style: const TextStyle(fontWeight: FontWeight.w600, color: Brand.ink, fontSize: 14.5),
                ),
                subtitle: ch.marks != null
                    ? Text('${ch.marks} marks', style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5))
                    : null,
                children: [
                  if (ch.notes != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Text(ch.notes!, style: const TextStyle(height: 1.5, color: Brand.inkSoft)),
                    ),
                  for (final t in ch.topics) ...[
                    Text(t.title, style: const TextStyle(fontWeight: FontWeight.w600, color: Brand.ink)),
                    if (t.titleNp != null && t.titleNp != t.title)
                      Text(t.titleNp!, style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5)),
                    const SizedBox(height: 6),
                    if (t.keyPoints.isNotEmpty) BulletList(t.keyPoints),
                    const SizedBox(height: 4),
                  ],
                  if (ch.practiceQuizSetId != null)
                    OutlinedButton.icon(
                      onPressed: () => Navigator.of(context).push(MaterialPageRoute(
                        builder: (_) => QuizTakeScreen.byId(ch.practiceQuizSetId!),
                      )),
                      icon: const Icon(Icons.quiz_outlined, size: 18),
                      label: const Text('Practice this chapter'),
                    ),
                ],
              ),
            ),
        ]),
      ),
    );
  }
}
