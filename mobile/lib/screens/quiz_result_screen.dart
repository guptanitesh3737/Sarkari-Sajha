import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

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
  });
  final QuizBundle bundle;
  final Map<String, int> answers;
  final int timeTakenSeconds;
  final bool timeUp;

  @override
  State<QuizResultScreen> createState() => _QuizResultScreenState();
}

enum _SaveState { idle, saving, saved, failed, signedOut }

class _QuizResultScreenState extends State<QuizResultScreen> {
  late final QuizScore _score =
      QuizScore.compute(widget.bundle.questions, widget.answers, widget.bundle.set.negativeMarkRate);
  _SaveState _save = _SaveState.idle;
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
        answers: widget.answers,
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
      MaterialPageRoute(builder: (_) => const AuthScreen(reason: 'Sign in to save this score to your history.')),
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
        ? 'Tremendous!'
        : s.percentage >= 60
            ? 'Great work!'
            : s.percentage >= 40
                ? 'Good effort!'
                : 'Keep going!';

    return Scaffold(
      backgroundColor: Brand.canvas,
      body: SkyBackground(
        child: SafeArea(
          bottom: false,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 40),
            children: [
              const Align(alignment: Alignment.centerLeft, child: BackPill(label: 'Back to tests')),
              const SizedBox(height: 22),
              if (widget.timeUp)
                const Padding(
                  padding: EdgeInsets.only(bottom: 14),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: Pill("Time's up: submitted automatically", fg: Brand.amber, bg: Brand.amberBg, icon: LucideIcons.timerOff),
                  ),
                ),
              // Report card: score ring with a stamp, pass badge, coach and the answer strip.
              RcPaper(
                tape: passed == true ? const Color(0xFFC9F3E1) : const Color(0xFFFFD6A8),
                padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Text(set.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Color(0xFF64748B), fontSize: 12.5)),
                  const SizedBox(height: 4),
                  Text(headline, style: rcHand(size: 24, color: rcTone(s.percentage))),
                  const SizedBox(height: 14),
                  Center(
                    child: SizedBox(
                      width: 210,
                      height: 184,
                      child: Stack(clipBehavior: Clip.none, alignment: Alignment.center, children: [
                        SketchRing(
                          value: s.percentage,
                          size: 176,
                          child: Column(mainAxisSize: MainAxisSize.min, children: [
                            const Text('Your score', style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
                            Text(_fmt(s.score), style: rcBig(38)),
                            Text('out of ${s.total}', style: const TextStyle(fontSize: 14, color: Color(0xFF64748B))),
                          ]),
                        ),
                        Positioned(top: -6, right: 0, child: ScoreStamp(pct: s.percentage)),
                      ]),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Center(
                    child: Wrap(spacing: 8, runSpacing: 8, alignment: WrapAlignment.center, children: [
                      if (passed != null)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                          decoration: BoxDecoration(
                            color: passed ? const Color(0xFF059669) : const Color(0xFFFEF3C7),
                            borderRadius: BorderRadius.circular(99),
                          ),
                          child: Text(
                            passed ? 'Passed' : 'Not passed yet${passPct != null ? ' · pass $passPct%' : ''}',
                            style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: passed ? Colors.white : const Color(0xFF78350F)),
                          ),
                        ),
                      FactChip(LucideIcons.timer, '${mins}m ${secs}s'),
                    ]),
                  ),
                  const SizedBox(height: 20),
                  AnswerStrip(correct: s.correct, wrong: s.incorrect, skipped: s.skipped),
                  if (s.deducted > 0) ...[
                    const SizedBox(height: 10),
                    Text('Negative marking: −${_fmt(s.deducted)}',
                        textAlign: TextAlign.center, style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5)),
                  ],
                  const SizedBox(height: 20),
                  Coach(
                    pose: pose,
                    text: line,
                    size: 72,
                    action: Wrap(spacing: 8, runSpacing: 8, children: [
                      InkPill(
                        label: 'Try again',
                        icon: LucideIcons.rotateCcw,
                        height: 44,
                        fontSize: 15,
                        onTap: () => Navigator.of(context).pushReplacement(
                          MaterialPageRoute(builder: (_) => QuizTakeScreen(bundle: widget.bundle)),
                        ),
                      ),
                      OutlinedButton(
                        style: OutlinedButton.styleFrom(minimumSize: const Size(44, 44), side: const BorderSide(color: Color(0xFFCBD5E1), width: 2)),
                        onPressed: () => Navigator.of(context).pop(),
                        child: const Text('Back to tests'),
                      ),
                    ]),
                  ),
                  const SizedBox(height: 14),
                  _saveBanner(),
                ]),
              ),
              if (topics.length > 1) ...[
                const SizedBox(height: 24),
                Padding(
                  padding: const EdgeInsets.only(left: 4, bottom: 12),
                  child: Text('By topic', style: Fonts.display(20, weight: FontWeight.w600)),
                ),
                Container(
                  padding: const EdgeInsets.fromLTRB(18, 18, 18, 8),
                  decoration: softCard(radius: 24),
                  child: Column(children: [
                    for (final (t, r, n) in topics) QuizScoreBar(label: t, right: r, total: n),
                  ]),
                ),
              ],
              const SizedBox(height: 24),
              Padding(
                padding: const EdgeInsets.only(left: 4, right: 4, bottom: 12),
                child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  Expanded(child: Text('Check your answers', style: Fonts.display(20, weight: FontWeight.w600))),
                  Text('Tap to open', style: rcHand(size: 14, color: Brand.inkSoft)),
                ]),
              ),
              for (var i = 0; i < widget.bundle.questions.length; i++) ...[
                _ReviewCard(index: i, q: widget.bundle.questions[i], chosen: widget.answers[widget.bundle.questions[i].id]),
                const SizedBox(height: 10),
              ],
              const SizedBox(height: 10),
              InkPill(label: 'Done', expand: true, height: 52, onTap: () => Navigator.of(context).pop()),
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
      _SaveState.idle || _SaveState.saving => const Row(children: [
          SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
          SizedBox(width: 8),
          Text('Saving your score…', style: TextStyle(color: Brand.inkSoft)),
        ]),
      _SaveState.saved => const Row(children: [
          Icon(LucideIcons.cloudCheck, size: 18, color: Color(0xFF027A48)),
          SizedBox(width: 8),
          Text('Score saved to your account', style: TextStyle(color: Color(0xFF027A48), fontWeight: FontWeight.w700)),
        ]),
      _SaveState.failed => Row(children: [
          const Icon(LucideIcons.circleAlert, size: 18, color: Brand.red),
          const SizedBox(width: 8),
          Expanded(child: Text(_saveError ?? 'Could not save score', style: const TextStyle(color: Brand.red))),
          TextButton(onPressed: _submit, child: const Text('Retry')),
        ]),
      _SaveState.signedOut => Row(children: [
          const Expanded(
            child: Text('Sign in to save this score and track progress.', style: TextStyle(color: Brand.inkSoft)),
          ),
          TextButton(onPressed: _signInAndSave, child: const Text('Sign in')),
        ]),
    };
  }

  static String _fmt(double v) => v == v.roundToDouble() ? v.toInt().toString() : v.toStringAsFixed(2);
}

class _ReviewCard extends StatelessWidget {
  const _ReviewCard({required this.index, required this.q, required this.chosen});
  final int index;
  final QuizQuestion q;
  final int? chosen;

  @override
  Widget build(BuildContext context) {
    final correct = q.correctIndex;
    final status = chosen == null ? 'Left' : (chosen == correct ? 'Right' : 'Wrong');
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
          title: Text('${index + 1}. ${q.text}',
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontWeight: FontWeight.w600, color: Brand.ink, fontSize: 14.5, height: 1.35)),
          subtitle: Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Wrap(
              spacing: 6,
              runSpacing: 6,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Pill(status, fg: fg == rcGood ? const Color(0xFF027A48) : fg, bg: bg),
                if (q.hasOrigin) QuestionOriginTag(question: q),
              ],
            ),
          ),
          expandedCrossAxisAlignment: CrossAxisAlignment.start,
          childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          children: [
            Text(q.text, style: const TextStyle(fontWeight: FontWeight.w700, color: Brand.ink, fontSize: 15, height: 1.4)),
            const SizedBox(height: 10),
            for (var i = 0; i < q.options.length; i++)
              Container(
                margin: const EdgeInsets.only(bottom: 6),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                decoration: BoxDecoration(
                  color: i == correct ? Brand.greenBg : (i == chosen ? Brand.redBg : Colors.transparent),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(children: [
                  Icon(
                    i == correct ? LucideIcons.circleCheck : (i == chosen ? LucideIcons.circleX : LucideIcons.circle),
                    size: 20,
                    color: i == correct ? rcGood : (i == chosen ? rcLow : Brand.border),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(q.options[i],
                        style: TextStyle(color: Brand.ink, fontWeight: i == correct ? FontWeight.w700 : FontWeight.w400)),
                  ),
                  if (i == chosen)
                    const Padding(
                      padding: EdgeInsets.only(left: 6),
                      child: Text('You', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: Brand.inkSoft)),
                    ),
                ]),
              ),
            if (q.explanation != null) ...[
              const SizedBox(height: 6),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(16)),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Icon(LucideIcons.lightbulb, size: 18, color: Brand.accentInk),
                  const SizedBox(width: 8),
                  Expanded(child: Text(q.explanation!, style: const TextStyle(color: Brand.ink, height: 1.45))),
                ]),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
