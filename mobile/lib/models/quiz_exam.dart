import 'quiz.dart';

/// One paper of an exam in the bundled question bank, with its sets split by kind.
class QuizPaper {
  QuizPaper({required this.id, required this.name, this.nameNp, this.type, required this.order});
  final String id;
  final String name;
  final String? nameNp;

  /// 'objective_mcq' | 'subjective_written' | 'practical'
  final String? type;
  final int order;
  /// Real past exam papers (one set per sitting), newest first.
  final List<QuizSet> pastPapers = [];
  /// Past-paper questions of one subject (only where the subject also has model questions).
  final List<QuizSet> pyqs = [];
  final List<QuizSet> mocks = [];
  final List<QuizSet> subjects = [];
  final List<QuizSet> topics = [];

  String get typeLabel => switch (type) {
        'objective_mcq' => 'Objective',
        'subjective_written' => 'Subjective',
        'practical' => 'Practical',
        _ => '',
      };

  /// "P1", "P2"… for numbered papers; null for the combined 'all' paper.
  String? get badge {
    final m = RegExp(r'^p(\d+)$').firstMatch(id);
    return m == null ? null : 'P${m.group(1)}';
  }

  void _sort() {
    int byOrder(QuizSet a, QuizSet b) => (a.order ?? 0).compareTo(b.order ?? 0);
    pastPapers.sort(byOrder);
    pyqs.sort(byOrder);
    mocks.sort(byOrder);
    subjects.sort(byOrder);
    topics.sort(byOrder);
  }
}

/// An exam (e.g. Kharidar) and all its question-bank sets, grouped by paper.
class QuizExam {
  QuizExam({
    required this.slug,
    required this.name,
    this.nameNp,
    required this.shortName,
    this.shortNameNp,
    this.organization,
    this.level,
    required this.rank,
  });
  final String slug;
  final String name;
  final String? nameNp;
  final String shortName;
  final String? shortNameNp;
  final String? organization;
  final String? level;
  final int rank;
  final List<QuizPaper> papers = [];

  String get imageAsset => 'assets/exams/$slug.png';

  /// Short label for the organisation, e.g. "PSC", "Nepal Police".
  String? get orgShort {
    final o = organization;
    if (o == null) return null;
    if (o.contains('Police')) return 'Nepal Police';
    return RegExp(r'\(([A-Z]{2,6})\)').firstMatch(o)?.group(1) ?? o;
  }

  int get pastPaperCount => papers.fold(0, (n, p) => n + p.pastPapers.length);
  /// Real dated past-paper questions (each sits in exactly one past-paper set).
  int get pyqQuestionCount => papers.fold(0, (n, p) => n + p.pastPapers.fold(0, (m, s) => m + s.totalQuestions));
  /// Every BS year a past-paper set covers (sorted), for the "Past papers 2068–2083" label.
  List<String> get pyqYears => [
        for (final p in papers)
          for (final s in [...p.pastPapers, ...p.pyqs]) ...[?s.yearFrom, ?s.yearTo],
      ]..sort();
  int get mockCount => papers.fold(0, (n, p) => n + p.mocks.length);
  int get practiceSetCount => papers.fold(0, (n, p) => n + p.subjects.length + p.topics.length);
  int get subjectCount => {for (final p in papers) for (final s in p.subjects) s.subjectName ?? s.id}.length;

  /// Every question sits in exactly one subject set, so this is the bank size.
  int get questionCount =>
      papers.fold(0, (n, p) => n + p.subjects.fold(0, (m, s) => m + s.totalQuestions));

  /// Groups the `qb-` sets by exam (sorted by exam rank) and paper (sorted by
  /// paper order, the combined 'all' paper first).
  static List<QuizExam> group(Iterable<QuizSet> sets) {
    final exams = <String, QuizExam>{};
    final papers = <String, Map<String, QuizPaper>>{};
    for (final s in sets) {
      if (!s.isBank) continue;
      final slug = s.examProfile!;
      final exam = exams.putIfAbsent(
        slug,
        () => QuizExam(
          slug: slug,
          name: s.examName ?? s.category ?? slug,
          nameNp: s.examNameNp,
          shortName: s.category ?? s.examName ?? slug,
          shortNameNp: s.categoryNp,
          organization: s.examOrg,
          level: s.examLevel,
          rank: s.examRank ?? 999,
        ),
      );
      final pid = s.paperId ?? 'all';
      final paper = papers.putIfAbsent(slug, () => {}).putIfAbsent(pid, () {
        final p = QuizPaper(
          id: pid,
          name: s.paperName ?? (pid == 'all' ? 'All papers' : pid.toUpperCase()),
          nameNp: s.paperNameNp,
          type: s.paperType,
          order: pid == 'all' ? -1 : (s.paperOrder ?? 999),
        );
        exam.papers.add(p);
        return p;
      });
      switch (s.kind) {
        case 'pyq':
          (s.isPastPaper ? paper.pastPapers : paper.pyqs).add(s);
        case 'mock':
          paper.mocks.add(s);
        case 'topic':
          paper.topics.add(s);
        default:
          paper.subjects.add(s);
      }
    }
    for (final e in exams.values) {
      e.papers.sort((a, b) => a.order.compareTo(b.order));
      for (final p in e.papers) {
        p._sort();
      }
    }
    return exams.values.toList()..sort((a, b) => a.rank.compareTo(b.rank));
  }
}

/// Set titles repeat the exam (and paper) name, e.g. "Kharidar · Paper I · Set 1".
/// Inside an exam screen only the distinctive part is needed.
String shortSetTitle(String title, QuizSet s, {bool np = false}) {
  if (s.kind == 'topic' && s.topic != null) return (np ? s.topicNp : null) ?? s.topic!;
  final subject = (np ? s.subjectNameNp : null) ?? s.subjectName;
  if (subject != null && (s.kind == 'subject' || s.kind == 'pyq') && !s.isPastPaper) {
    return s.part > 0 ? '$subject · ${np ? 'सेट' : 'Set'} ${s.part}' : subject;
  }
  if (s.isPastPaper) return title;
  final parts = title.split(' · ');
  if (parts.length > 1) {
    return s.kind == 'subject' ? parts.last : parts.sublist(1).join(' · ');
  }
  for (final prefix in [s.category, s.categoryNp]) {
    if (prefix != null && title.startsWith('$prefix ') && title.length > prefix.length + 1) {
      return title.substring(prefix.length + 1);
    }
  }
  return title;
}
