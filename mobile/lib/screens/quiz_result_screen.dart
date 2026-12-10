import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/json.dart';
import '../models/quiz.dart';
import '../services/api.dart';
import '../services/attempts.dart';
import '../services/auth.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/question_origin.dart';
import '../widgets/quiz_bits.dart';
import '../widgets/report_card.dart';
import '../widgets/sky.dart';
import '../widgets/vacancies_parts.dart' show FactChip;
import 'auth_screen.dart';
import 'quiz_take_screen.dart';

class QuizResultScreen extends StatefulWidget {
  const QuizResultScreen({
    super.key,
    required this.bundle,
    required this.answers,
    required this.timeTakenSeconds,
    this.timeUp = false,
    this.serverAnswers,
    this.retryBundle,
  });
  final QuizBundle bundle;
  final Map<String, int> answers;

  /// [answers] in the server's option order (differs when options were shuffled).
  final Map<String, int>? serverAnswers;

  /// The unshuffled set, for "Try again".
  final QuizBundle? retryBundle;
  final int timeTakenSeconds;
  final bool timeUp;

  @override
  State<QuizResultScreen> createState() => _QuizResultScreenState();
}

enum _SaveState { idle, saving, saved, failed, signedOut }

class _QuizResultScreenState extends State<QuizResultScreen> {
  late final QuizScore _score = QuizScore.compute(widget.bundle.questions, widget.answers, widget.bundle.set.negativeMarkRate);
  _SaveState _save = _SaveState.idle;
  String _review = 'all';
  String? _saveError;
  bool? _serverPassed;

  @override
  void initState() {
    super.initState();
    _submit();
  }

  Future<void> _submit() async {
    if (!AuthService.instance.isSignedIn) {
      setState(() => _save = _SaveState.signedOut);
      return;
    }
    setState(() {
      _save = _SaveState.saving;
      _saveError = null;
    });
    try {
      final Json r = await Api.instance.submitQuiz(
        quizSetId: widget.bundle.set.id,
        answers: widget.serverAnswers ?? widget.answers,
        timeTakenSeconds: widget.timeTakenSeconds,
      );
      if (!mounted) return;
      setState(() {
        _save = _SaveState.saved;
        AttemptStore.instance.refresh();
        if (r['passed'] is bool) _serverPassed = r['passed'] as bool;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _save = _SaveState.failed;
          _saveError = e.toString();
        });
      }
    }
  }

  Future<void> _signInAndSave() async {
    final ok = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => AuthScreen(reason: tr('Sign in to save this score to your history.', 'यो अंक सुरक्षित गर्न साइन इन गर्नुहोस्।')),
      ),
    );
    if (ok == true && mounted) _submit();
  }

  /// Right / total per topic, in question order.
  List<(String, int, int)> _byTopic() {
    final m = <String, (int, int)>{};
    for (final q in widget.bundle.questions) {
      final t = q.topic;
      if (t == null || t.trim().isEmpty) continue;
      final r = m[t] ?? (0, 0);
      final ok = widget.answers[q.id] != null && widget.answers[q.id] == q.correctIndex;
      m[t] = (r.$1 + (ok ? 1 : 0), r.$2 + 1);
    }
    return [for (final e in m.entries) (e.key, e.value.$1, e.value.$2)];
  }

  @override
  Widget build(BuildContext context) {
    final s = _score;
    final set = widget.bundle.set;
    final passPct = set.passThreshold == null ? null : (set.passThreshold! * 100).round();
    final passed = _serverPassed ?? (passPct == null ? null : s.percentage >= passPct);
    final mins = widget.timeTakenSeconds ~/ 60, secs = widget.timeTakenSeconds % 60;
    final topics = _byTopic();
    String? weak;
    var weakPct = 70;
    for (final (t, r, n) in topics) {
      final pct = n == 0 ? 100 : (r * 100 / n).round();
      if (pct < weakPct) {
        weakPct = pct;
        weak = t;
      }
    }
    final (pose, line) = coachLine(s.correct, s.total, weak: topics.length > 1 ? weak : null);
    final headline = s.percentage >= 80
        ? tr('Tremendous!', 'उत्कृष्ट!')
        : s.percentage >= 60
        ? tr('Great work!', 'धेरै राम्रो!')
        : s.percentage >= 40
        ? tr('Good effort!', 'राम्रो प्रयास!')
        : tr('Keep going!', 'अभ्यास जारी राख्नुहोस्!');
    final qs = widget.bundle.questions;
    String statusOf(QuizQuestion q) {
      final c = widget.answers[q.id];
      return c == null ? 'left' : (c == q.correctIndex ? 'right' : 'wrong');
    }

    final counts = <String, int>{'all': qs.length, 'wrong': 0, 'right': 0, 'left': 0};
    for (final q in qs) {
      counts[statusOf(q)] = counts[statusOf(q)]! + 1;
    }
    final shown = [
      for (var i = 0; i < qs.length; i++)
        if (_review == 'all' || statusOf(qs[i]) == _review) i,
    ];

    return Scaffold(
      backgroundColor: Brand.canvas,
      body: SkyBackground(
        child: SafeArea(
          bottom: false,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 40),
            children: [
              Align(
                alignment: Alignment.centerLeft,
                child: BackPill(label: tr('Back to tests', 'सबै परीक्षा')),
              ),
              const SizedBox(height: 22),
              if (widget.timeUp)
                Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: Pill(
                      tr("Time's up: submitted automatically", 'समय सकियो: आफैं बुझाइयो'),
                      fg: Brand.amber,
                      bg: Brand.amberBg,
                      icon: LucideIcons.timerOff,
                    ),
                  ),
                ),
              // Report card: score ring with a stamp, pass badge, coach and the answer strip.
              RcPaper(
                tape: passed == true ? const Color(0xFFC9F3E1) : const Color(0xFFFFD6A8),
                padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      set.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Color(0xFF64748B), fontSize: 12.5),
                    ),
                    const SizedBox(height: 4),
                    Text(headline, style: rcHand(size: 24, color: rcTone(s.percentage))),
                    const SizedBox(height: 14),
                    Center(
                      child: SizedBox(
                        width: 210,
                        height: 184,
                        child: Stack(
                          clipBehavior: Clip.none,
                          alignment: Alignment.center,
                          children: [
                            SketchRing(
                              value: s.percentage,
                              size: 176,
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(tr('Your score', 'तपाईंको अंक'), style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
                                  Text(trNum(_fmt(s.score)), style: rcBig(38)),
                                  Text(
                                    tr('out of ${s.total}', '${trNum(s.total)} मध्ये'),
                                    style: const TextStyle(fontSize: 14, color: Color(0xFF64748B)),
                                  ),
                                ],
                              ),
                            ),
                            Positioned(top: -6, right: 0, child: ScoreStamp(pct: s.percentage)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Center(
                      child: Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        alignment: WrapAlignment.center,
                        children: [
                          if (passed != null)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                              decoration: BoxDecoration(
                                color: passed ? const Color(0xFF059669) : const Color(0xFFFEF3C7),
                                borderRadius: BorderRadius.circular(99),
                              ),
                              child: Text(
                                passed
                                    ? tr('Passed', 'उत्तीर्ण')
                                    : '${tr('Not passed yet', 'अनुत्तीर्ण')}${passPct != null ? ' · ${tr('pass', 'पास')} ${trNum(passPct)}%' : ''}',
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                  color: passed ? Colors.white : const Color(0xFF78350F),
                                ),
                              ),
                            ),
                          FactChip(LucideIcons.timer, '${mins}m ${secs}s'),
                        ],
                      ),
                    ),
                    const SizedBox(height: 20),
                    AnswerStrip(correct: s.correct, wrong: s.incorrect, skipped: s.skipped),
                    if (s.deducted > 0) ...[
                      const SizedBox(height: 10),
                      Text(
                        '${tr('Negative marking', 'ऋणात्मक अंक')}: −${trNum(_fmt(s.deducted))}',
                        textAlign: TextAlign.center,
                        style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5),
                      ),
                    ],
                    const SizedBox(height: 20),
                    Coach(
                      pose: pose,
                      text: line,
                      size: 72,
                      action: Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          InkPill(
                            label: tr('Try again', 'फेरि दिनुहोस्'),
                            icon: LucideIcons.rotateCcw,
                            height: 44,
                            fontSize: 15,
                            onTap: () => Navigator.of(context).pushReplacement(
                              MaterialPageRoute(builder: (_) => QuizTakeScreen(bundle: widget.retryBundle ?? widget.bundle)),
                            ),
                          ),
                          OutlinedButton(
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size(44, 44),
                              side: const BorderSide(color: Color(0xFFCBD5E1), width: 2),
                            ),
                            onPressed: () => Navigator.of(context).pop(),
                            child: Text(tr('Back to tests', 'सबै परीक्षा')),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    _saveBanner(),
                  ],
                ),
              ),
              if (topics.length > 1) ...[
                const SizedBox(height: 24),
                Padding(
                  padding: const EdgeInsets.only(left: 4, bottom: 12),
                  child: Text(tr('By topic', 'विषयगत शुद्धता'), style: Fonts.display(20, weight: FontWeight.w600)),
                ),
                Container(
                  padding: const EdgeInsets.fromLTRB(18, 18, 18, 8),
                  decoration: softCard(radius: 24),
                  child: Column(
                    children: [for (final (t, r, n) in topics) QuizScoreBar(label: t, right: r, total: n)],
                  ),
                ),
              ],
              const SizedBox(height: 24),
              Padding(
                padding: const EdgeInsets.only(left: 4, right: 4, bottom: 12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: Text(tr('Check your answers', 'हरेक प्रश्न हेर्नुहोस्'), style: Fonts.display(20, weight: FontWeight.w600)),
                    ),
                    Text(tr('Tap to open', 'खोल्न थिच्नुहोस्'), style: rcHand(size: 14, color: Brand.inkSoft)),
                  ],
                ),
              ),
              // All / Wrong / Right / Left, like the website.
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final (id, label, color) in [
                    ('all', tr('All', 'सबै'), Brand.ink),
                    ('wrong', tr('Wrong', 'गलत'), const Color(0xFFE11D48)),
                    ('right', tr('Right', 'सही'), const Color(0xFF059669)),
                    ('left', tr('Left', 'छोडेको'), const Color(0xFF64748B)),
                  ])
                    InkPill(
                      label: '$label  ${trNum(counts[id]!)}',
                      height: 40,
                      fontSize: 13.5,
                      color: _review == id ? color : Colors.white,
                      fg: _review == id ? Colors.white : Brand.ink,
                      onTap: () => setState(() => _review = id),
                    ),
                ],
              ),
              const SizedBox(height: 12),
              if (shown.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 18),
                  child: Center(
                    child: Text(tr('Nothing here.', 'यहाँ केही छैन।'), style: rcHand(size: 17, color: Brand.inkSoft)),
                  ),
                ),
              for (final i in shown) ...[
                _ReviewCard(key: ValueKey(qs[i].id), index: i, q: qs[i], chosen: widget.answers[qs[i].id]),
                const SizedBox(height: 10),
              ],
              const SizedBox(height: 10),
              InkPill(label: tr('Done', 'सकियो'), expand: true, height: 52, onTap: () => Navigator.of(context).pop()),
            ],
          ),
        ),
      ),
    );
  }

  Widget _saveBanner() {
    return Container(
      constraints: const BoxConstraints(minHeight: 48),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
      decoration: BoxDecoration(
        color: _save == _SaveState.failed ? Brand.redBg : (_save == _SaveState.saved ? Brand.greenBg : Brand.sky50),
        borderRadius: BorderRadius.circular(16),
      ),
      alignment: Alignment.centerLeft,
      child: _saveRow(),
    );
  }

  Widget _saveRow() {
    return switch (_save) {
      _SaveState.idle || _SaveState.saving => Row(
        children: [
          const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
          const SizedBox(width: 8),
          Text(tr('Saving your score…', 'अंक सुरक्षित गर्दै…'), style: const TextStyle(color: Brand.inkSoft)),
        ],
      ),
      _SaveState.saved => Row(
        children: [
          const Icon(LucideIcons.cloudCheck, size: 18, color: Color(0xFF027A48)),
          const SizedBox(width: 8),
          Text(
            tr('Score saved to your account', 'अंक तपाईंको खातामा सुरक्षित भयो'),
            style: const TextStyle(color: Color(0xFF027A48), fontWeight: FontWeight.w700),
          ),
        ],
      ),
      _SaveState.failed => Row(
        children: [
          const Icon(LucideIcons.circleAlert, size: 18, color: Brand.red),
          const SizedBox(width: 8),
          Expanded(
            child: Text(_saveError ?? tr('Could not save score', 'अंक सुरक्षित भएन'), style: const TextStyle(color: Brand.red)),
          ),
          TextButton(onPressed: _submit, child: Text(tr('Retry', 'पुनः प्रयास'))),
        ],
      ),
      _SaveState.signedOut => Row(
        children: [
          Expanded(
            child: Text(
              tr('Sign in to save this score and track progress.', 'अंक सुरक्षित गर्न र प्रगति हेर्न साइन इन गर्नुहोस्।'),
              style: const TextStyle(color: Brand.inkSoft),
            ),
          ),
          TextButton(onPressed: _signInAndSave, child: Text(tr('Sign in', 'साइन इन'))),
        ],
      ),
    };
  }

  static String _fmt(double v) => v == v.roundToDouble() ? v.toInt().toString() : v.toStringAsFixed(2);
}

class _ReviewCard extends StatefulWidget {
  const _ReviewCard({super.key, required this.index, required this.q, required this.chosen});
  final int index;
  final QuizQuestion q;
  final int? chosen;

  @override
  State<_ReviewCard> createState() => _ReviewCardState();
}

class _ReviewCardState extends State<_ReviewCard> {
  Json? _ai;
  bool _aiBusy = false;

  /// "Explain with AI" (website QuizEngine → /quizzes/ai-explain).
  Future<void> _explain() async {
    final q = widget.q;
    setState(() => _aiBusy = true);
    try {
      final r = await Api.instance.aiExplain(
        questionText: q.text,
        selected: widget.chosen == null ? 'No Option Selected' : q.options[widget.chosen!],
        correct: q.correctIndex == null ? 'N/A' : q.options[q.correctIndex!],
        topic: q.topic,
      );
      if (mounted) setState(() => _ai = r);
    } catch (e) {
      if (mounted) showSnack(context, e.toString());
    } finally {
      if (mounted) setState(() => _aiBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final q = widget.q;
    final chosen = widget.chosen;
    final index = widget.index;
    final correct = q.correctIndex;
    final status = chosen == null ? 'Left' : (chosen == correct ? 'Right' : 'Wrong');
    final statusLabel = switch (status) {
      'Right' => tr('Right', 'सही'),
      'Wrong' => tr('Wrong', 'गलत'),
      _ => tr('Left', 'छोडेको'),
    };
    final np = AppLang.instance.np;
    final ai = _ai;
    final explanation = np && q.explanationNp != null ? q.explanationNp : q.explanation;
    final aiText = ai == null
        ? null
        : (np ? str(ai['explanationNp']) ?? str(ai['explanationEn']) : str(ai['explanationEn']) ?? str(ai['explanationNp']));
    final tip = ai == null ? null : str(ai['mnemonicTip']);
    final (fg, bg, icon) = switch (status) {
      'Right' => (rcGood, Brand.greenBg, LucideIcons.check),
      'Wrong' => (rcLow, Brand.redBg, LucideIcons.x),
      _ => (Brand.grey, Brand.greyBg, LucideIcons.minus),
    };
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFE8EDF3), width: 2),
      ),
      clipBehavior: Clip.antiAlias,
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          shape: const Border(),
          collapsedShape: const Border(),
          tilePadding: const EdgeInsets.fromLTRB(12, 4, 12, 4),
          leading: Transform.rotate(
            angle: -0.1,
            child: Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(color: fg, shape: BoxShape.circle),
              child: Icon(icon, color: Colors.white, size: 20),
            ),
          ),
          title: Text(
            '${index + 1}. ${q.text}',
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontWeight: FontWeight.w600, color: Brand.ink, fontSize: 14.5, height: 1.35),
          ),
          subtitle: Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Wrap(
              spacing: 6,
              runSpacing: 6,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Pill(statusLabel, fg: fg == rcGood ? const Color(0xFF027A48) : fg, bg: bg),
                if (q.hasOrigin) QuestionOriginTag(question: q),
              ],
            ),
          ),
          expandedCrossAxisAlignment: CrossAxisAlignment.start,
          childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          children: [
            Text(
              q.text,
              style: const TextStyle(fontWeight: FontWeight.w700, color: Brand.ink, fontSize: 15, height: 1.4),
            ),
            const SizedBox(height: 10),
            for (var i = 0; i < q.options.length; i++)
              Container(
                margin: const EdgeInsets.only(bottom: 6),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                decoration: BoxDecoration(
                  color: i == correct ? Brand.greenBg : (i == chosen ? Brand.redBg : Colors.transparent),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    Icon(
                      i == correct ? LucideIcons.circleCheck : (i == chosen ? LucideIcons.circleX : LucideIcons.circle),
                      size: 20,
                      color: i == correct ? rcGood : (i == chosen ? rcLow : Brand.border),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        q.options[i],
                        style: TextStyle(color: Brand.ink, fontWeight: i == correct ? FontWeight.w700 : FontWeight.w400),
                      ),
                    ),
                    if (i == chosen)
                      Padding(
                        padding: const EdgeInsets.only(left: 6),
                        child: Text(
                          tr('You', 'तपाईं'),
                          style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: Brand.inkSoft),
                        ),
                      ),
                  ],
                ),
              ),
            for (final (text, isAi) in [(explanation, false), (aiText, true)])
              if (text != null) ...[
                const SizedBox(height: 6),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: isAi ? const Color(0xFFF5F3FF) : Brand.sky50, borderRadius: BorderRadius.circular(16)),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(isAi ? LucideIcons.sparkles : LucideIcons.lightbulb, size: 18, color: Brand.accentInk),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (isAi)
                              Padding(
                                padding: const EdgeInsets.only(bottom: 4),
                                child: Text(
                                  tr('AI explanation', 'एआई व्याख्या'),
                                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Brand.inkSoft),
                                ),
                              ),
                            Text(text, style: const TextStyle(color: Brand.ink, height: 1.45)),
                            if (isAi && tip != null) ...[
                              const SizedBox(height: 6),
                              Text(
                                '${tr('Memory tip', 'सम्झने तरिका')}: $tip',
                                style: const TextStyle(color: Brand.ink, fontWeight: FontWeight.w600, height: 1.4),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            if (ai == null && status != 'Right') ...[
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerLeft,
                child: InkPill(
                  label: _aiBusy ? tr('Explaining…', 'व्याख्या गर्दै…') : tr('Explain with AI', 'एआईबाट व्याख्या'),
                  icon: LucideIcons.sparkles,
                  height: 38,
                  fontSize: 13,
                  color: Brand.sky100,
                  fg: const Color(0xFF0C4A6E),
                  onTap: _aiBusy ? null : _explain,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
