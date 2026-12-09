import 'package:material_ui/material_ui.dart';

import '../models/syllabus.dart';
import '../services/api.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/exam_art.dart';
import '../widgets/floating_art.dart';
import '../widgets/sign_in_gate.dart';
import 'quiz_take_screen.dart';

const _eyebrow = TextStyle(fontSize: 11.5, letterSpacing: 1, fontWeight: FontWeight.w700, color: Brand.sky500);

String _plural(int n, String word) => '$n ${n == 1 ? word : '${word}s'}';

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
                  const SizedBox(height: 4),
                  const Text(
                    'Official syllabi for Nepal\'s most-taken government exams.',
                    style: TextStyle(fontSize: 14, color: Brand.inkSoft, height: 1.4),
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    onChanged: (s) => setState(() => _query = s.trim()),
                    decoration: const InputDecoration(
                      hintText: 'Search exams, e.g. Kharidar',
                      prefixIcon: Icon(Icons.search_rounded),
                    ),
                  ),
                  const SizedBox(height: 16),
                  if (loading)
                    const _GridSkeleton()
                  else if (snap.hasError)
                    ErrorView(error: snap.error!, onRetry: _refresh)
                  else if (entries.isEmpty)
                    MessageView(
                      icon: Icons.menu_book_outlined,
                      character: 'read',
                      title: _query.isEmpty ? 'Syllabus coming soon' : 'No syllabus found',
                      message: _query.isEmpty
                          ? 'Verified syllabi are being added. Check back soon.'
                          : 'Try another exam name.',
                    )
                  else
                    _ExamGrid(entries: entries),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

class _GridSkeleton extends StatelessWidget {
  const _GridSkeleton();

  @override
  Widget build(BuildContext context) {
    Widget cell() => const Expanded(child: SkeletonBox(height: 236, radius: Radii.card));
    return Column(children: [
      for (var r = 0; r < 2; r++)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Row(children: [cell(), const SizedBox(width: 12), cell()]),
        ),
    ]);
  }
}

/// Two cards per row (one on narrow phones); cards in a row share the same height.
class _ExamGrid extends StatelessWidget {
  const _ExamGrid({required this.entries});
  final List<(SyllabusPost, Color)> entries;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, c) {
        final cols = c.maxWidth < 328 ? 1 : 2; // ~360dp screen minus page padding
        const gap = 12.0;
        return Column(
          children: [
            for (var r = 0; r < entries.length; r += cols)
              Padding(
                padding: const EdgeInsets.only(bottom: gap),
                child: IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (var k = 0; k < cols; k++) ...[
                        if (k > 0) const SizedBox(width: gap),
                        Expanded(
                          child: r + k < entries.length
                              ? _ExamCard(post: entries[r + k].$1, tint: entries[r + k].$2)
                              : const SizedBox.shrink(),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

class _ExamCard extends StatelessWidget {
  const _ExamCard({required this.post, required this.tint});
  final SyllabusPost post;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    final p = post;
    final radius = BorderRadius.circular(Radii.card);
    return DecoratedBox(
      decoration: BoxDecoration(color: Colors.white, borderRadius: radius, boxShadow: Brand.softShadow),
      child: Material(
        color: Colors.transparent,
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () async {
            if (!await ensureSignedIn(context, artAsset: p.imageAsset) || !context.mounted) return;
            Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => SyllabusDetailScreen(post: p, tint: tint),
              ),
            );
          },
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                height: 128,
                color: tint,
                alignment: Alignment.bottomCenter,
                padding: const EdgeInsets.only(top: 10, bottom: 6),
                child: ExamArt(asset: p.imageAsset, size: 108),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (p.orgShort != null) Pill(p.orgShort!, fg: Brand.ink, bg: tint.withValues(alpha: 0.55)),
                    const SizedBox(height: 8),
                    Text(
                      p.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 15.5,
                        fontWeight: FontWeight.w800,
                        color: Brand.ink,
                        height: 1.2,
                      ),
                    ),
                    if (p.titleNp != null)
                      Text(
                        p.titleNp!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 13, color: Brand.inkSoft),
                      ),
                    if (p.level != null) ...[
                      const SizedBox(height: 6),
                      Text(
                        p.level!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12, color: Brand.inkFaint),
                      ),
                    ],
                  ],
                ),
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
                child: Row(
                  children: [
                    const Icon(Icons.layers_outlined, size: 14, color: Brand.sky500),
                    const SizedBox(width: 5),
                    Expanded(
                      child: Text(
                        [
                          _plural(p.papers.length, 'paper'),
                          if (p.topicCount > 0) _plural(p.topicCount, 'topic'),
                        ].join(' · '),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Brand.inkSoft),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SyllabusDetailScreen extends StatelessWidget {
  const SyllabusDetailScreen({super.key, required this.post, this.tint = Brand.sky100});
  final SyllabusPost post;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    final p = post;
    return MembersOnly(
      artAsset: p.imageAsset,
      title: p.title,
      child: _detail(p),
    );
  }

  Widget _detail(SyllabusPost p) {
    return Scaffold(
      appBar: AppBar(title: Text(p.title)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
        children: [
          _Hero(post: p, tint: tint),
          if (p.description != null || p.stages.isNotEmpty || p.sourceUrl != null) ...[
            const SizedBox(height: 14),
            _OverviewCard(post: p),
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
            Padding(
              padding: const EdgeInsets.only(left: 4, bottom: 10),
              child: Text('PAPERS · ${p.papers.length}', style: _eyebrow),
            ),
            for (final paper in p.papers) ...[_PaperCard(paper: paper, tint: tint), const SizedBox(height: 12)],
          ],
          if (p.verifiedAt != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: Text(
                'Checked against the official syllabus on ${p.verifiedAt}. Always confirm with the commission before the exam.',
                style: const TextStyle(color: Brand.inkFaint, fontSize: 12, height: 1.4),
              ),
            ),
        ],
      ),
    );
  }
}

class _Hero extends StatelessWidget {
  const _Hero({required this.post, required this.tint});
  final SyllabusPost post;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    final p = post;
    return Container(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Radii.card),
        boxShadow: Brand.softShadow,
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [tint, Color.lerp(tint, Colors.white, 0.75)!],
        ),
      ),
      child: Column(
        children: [
          FloatingArt(distance: 8, child: ExamArt(asset: p.imageAsset, size: 150)),
          const SizedBox(height: 10),
          if (p.orgShort != null) Pill(p.orgShort!, fg: Brand.ink, bg: Colors.white.withValues(alpha: 0.8)),
          const SizedBox(height: 10),
          Text(
            p.name,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: Brand.ink, height: 1.2),
          ),
          if (p.nameNp != null) ...[
            const SizedBox(height: 4),
            Text(
              p.nameNp!,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 15, color: Brand.inkSoft),
            ),
          ],
          if (p.level != null || p.service != null) ...[
            const SizedBox(height: 12),
            Wrap(
              alignment: WrapAlignment.center,
              spacing: 8,
              runSpacing: 8,
              children: [
                if (p.level != null)
                  Pill(p.level!, icon: Icons.workspace_premium_outlined, fg: Brand.ink, bg: Colors.white),
                if (p.service != null)
                  Pill(p.service!, icon: Icons.account_balance_outlined, fg: Brand.inkSoft, bg: Colors.white),
              ],
            ),
          ],
          if (p.organization != null && p.organization != p.orgShort) ...[
            const SizedBox(height: 10),
            Text(
              p.organization!,
              textAlign: TextAlign.center,
              style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5, height: 1.35),
            ),
          ],
        ],
      ),
    );
  }
}

class _OverviewCard extends StatelessWidget {
  const _OverviewCard({required this.post});
  final SyllabusPost post;

  @override
  Widget build(BuildContext context) {
    final p = post;
    return SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (p.description != null) ...[
            const Text('ABOUT THIS EXAM', style: _eyebrow),
            const SizedBox(height: 6),
            Text(p.description!, style: const TextStyle(height: 1.5, color: Brand.ink)),
          ],
          if (p.stages.isNotEmpty) ...[
            if (p.description != null) const SizedBox(height: 16),
            const Text('EXAM STAGES', style: _eyebrow),
            const SizedBox(height: 8),
            for (var i = 0; i < p.stages.length; i++) _StageRow(index: i + 1, stage: p.stages[i]),
          ],
          if (p.sourceUrl != null) ...[
            const SizedBox(height: 6),
            Material(
              color: Brand.greenBg,
              borderRadius: BorderRadius.circular(Radii.md),
              child: InkWell(
                borderRadius: BorderRadius.circular(Radii.md),
                onTap: () => openUrl(context, p.sourceUrl),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  child: Row(
                    children: [
                      const Icon(Icons.verified_outlined, size: 18, color: Color(0xFF059669)),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          p.sourceName ?? 'Official syllabus',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Color(0xFF027A48), fontSize: 13, fontWeight: FontWeight.w600),
                        ),
                      ),
                      const Icon(Icons.open_in_new_rounded, size: 16, color: Color(0xFF027A48)),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _StageRow extends StatelessWidget {
  const _StageRow({required this.index, required this.stage});
  final int index;
  final SyllabusStage stage;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 24,
            height: 24,
            alignment: Alignment.center,
            decoration: const BoxDecoration(color: Brand.ink, shape: BoxShape.circle),
            child: Text(
              '$index',
              style: const TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w700),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text(stage.name, style: const TextStyle(color: Brand.ink, fontSize: 13.5, height: 1.4)),
            ),
          ),
          if (stage.fullMarks != null) ...[
            const SizedBox(width: 8),
            Pill('${stage.fullMarks} marks', fg: Brand.ink, bg: Brand.sky100),
          ],
        ],
      ),
    );
  }
}

class _PaperCard extends StatelessWidget {
  const _PaperCard({required this.paper, required this.tint});
  final SyllabusPaper paper;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    final pp = paper;
    final meta = [
      if (pp.typeLabel.isNotEmpty) (Icons.edit_note_rounded, pp.typeLabel),
      if (pp.fullMarks != null) (Icons.star_outline_rounded, '${pp.fullMarks} marks'),
      if (pp.passMarks != null) (Icons.check_circle_outline_rounded, 'pass ${pp.passMarks}'),
      if (pp.minutes != null) (Icons.schedule_rounded, '${pp.minutes} min'),
    ];
    return SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (pp.number != null) ...[
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(color: tint, borderRadius: BorderRadius.circular(12)),
                  child: Text(
                    'P${pp.number}',
                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: Brand.ink),
                  ),
                ),
                const SizedBox(width: 12),
              ],
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      pp.name,
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Brand.ink, height: 1.3),
                    ),
                    if (pp.nameNp != null && pp.nameNp != pp.name)
                      Text(pp.nameNp!, style: const TextStyle(color: Brand.inkSoft, fontSize: 13)),
                  ],
                ),
              ),
            ],
          ),
          if (meta.isNotEmpty) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [for (final (icon, label) in meta) Pill(label, icon: icon, fg: Brand.inkSoft, bg: Brand.sky50)],
            ),
          ],
          if (pp.pattern != null) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(14)),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(Icons.help_outline_rounded, size: 16, color: Brand.sky500),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text.rich(
                      TextSpan(
                        children: [
                          const TextSpan(
                            text: 'Question pattern: ',
                            style: TextStyle(fontWeight: FontWeight.w700, color: Brand.ink),
                          ),
                          TextSpan(text: pp.pattern),
                        ],
                      ),
                      style: const TextStyle(color: Brand.inkSoft, fontSize: 13, height: 1.45),
                    ),
                  ),
                ],
              ),
            ),
          ],
          if (pp.chapters.isNotEmpty) ...[
            const SizedBox(height: 14),
            Text('UNITS · ${pp.chapters.length}', style: _eyebrow),
            const SizedBox(height: 4),
            for (var i = 0; i < pp.chapters.length; i++) ...[
              if (i > 0) const Divider(height: 1, color: Brand.border),
              _UnitTile(chapter: pp.chapters[i]),
            ],
          ],
        ],
      ),
    );
  }
}

class _UnitTile extends StatelessWidget {
  const _UnitTile({required this.chapter});
  final SyllabusChapter chapter;

  @override
  Widget build(BuildContext context) {
    final ch = chapter;
    final sub = [
      if (ch.marks != null) '${ch.marks} marks',
      if (ch.topics.isNotEmpty) _plural(ch.topics.length, 'topic'),
    ].join(' · ');
    return Theme(
      data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
      child: ExpansionTile(
        tilePadding: EdgeInsets.zero,
        childrenPadding: const EdgeInsets.only(bottom: 12),
        expandedCrossAxisAlignment: CrossAxisAlignment.start,
        iconColor: Brand.ink,
        collapsedIconColor: Brand.inkSoft,
        title: Text(
          '${ch.number != null ? '${ch.number}. ' : ''}${ch.title}',
          style: const TextStyle(fontWeight: FontWeight.w700, color: Brand.ink, fontSize: 14.5, height: 1.3),
        ),
        subtitle: sub.isEmpty ? null : Text(sub, style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5)),
        children: [
          if (ch.notes != null)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: Brand.amberBg, borderRadius: BorderRadius.circular(14)),
              child: Text(ch.notes!, style: const TextStyle(height: 1.5, color: Brand.ink, fontSize: 13.5)),
            ),
          for (final t in ch.topics) _TopicBlock(topic: t),
          if (ch.practiceQuizSetId != null)
            OutlinedButton.icon(
              onPressed: () async {
                if (!await ensureSignedIn(context) || !context.mounted) return;
                Navigator.of(context)
                    .push(MaterialPageRoute(builder: (_) => QuizTakeScreen.byId(ch.practiceQuizSetId!)));
              },
              icon: const Icon(Icons.quiz_outlined, size: 18),
              label: const Text('Practice this chapter'),
            ),
        ],
      ),
    );
  }
}

class _TopicBlock extends StatelessWidget {
  const _TopicBlock({required this.topic});
  final SyllabusTopic topic;

  @override
  Widget build(BuildContext context) {
    final t = topic;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Brand.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t.title,
            style: const TextStyle(fontWeight: FontWeight.w700, color: Brand.ink, fontSize: 14),
          ),
          if (t.titleNp != null && t.titleNp != t.title)
            Text(t.titleNp!, style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5)),
          const SizedBox(height: 8),
          if (t.keyPoints.isNotEmpty) BulletList(t.keyPoints),
        ],
      ),
    );
  }
}
