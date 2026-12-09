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
      appBar: AppBar(title: const Text('Your result')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          if (widget.timeUp)
            const Padding(
              padding: EdgeInsets.only(bottom: 14),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Pill("Time's up: submitted automatically", fg: Brand.amber, bg: Brand.amberBg, icon: Icons.timer_off_outlined),
              ),
            ),
          // Report card
          RcPaper(
            padding: const EdgeInsets.fromLTRB(16, 24, 16, 18),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Row(children: [
                SketchRing(
                  value: s.percentage,
                  size: 118,
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    Text('${s.percentage}%', style: rcBig(28, color: rcTone(s.percentage))),
                    const SizedBox(height: 3),
                    Text('${_fmt(s.score)} / ${s.total}', style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5, fontWeight: FontWeight.w600)),
                  ]),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(headline, style: rcHand(size: 24, color: rcTone(s.percentage), weight: FontWeight.w800)),
                    const SizedBox(height: 4),
                    Text(set.title,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Brand.ink, fontSize: 14, fontWeight: FontWeight.w700, height: 1.3)),
                    const SizedBox(height: 8),
                    Pill('${mins}m ${secs}s', icon: Icons.timer_outlined, fg: Brand.inkSoft, bg: Brand.greyBg),
                  ]),
                ),
              ]),
              if (passed != null) ...[
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: passed ? Brand.greenBg : Brand.redBg,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Row(children: [
                    Icon(passed ? Icons.verified_rounded : Icons.flag_rounded, color: passed ? quizGreen : Brand.red, size: 22),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        passed
                            ? 'Passed${passPct != null ? ' (pass mark $passPct%)' : ''}'
                            : 'Below pass mark${passPct != null ? ' ($passPct%)' : ''}',
                        style: TextStyle(color: passed ? quizGreen : Brand.red, fontWeight: FontWeight.w800, fontSize: 14),
                      ),
                    ),
                  ]),
                ),
              ],
              const SizedBox(height: 16),
              AnswerStrip(correct: s.correct, wrong: s.incorrect, skipped: s.skipped),
              if (s.deducted > 0) ...[
                const SizedBox(height: 10),
                Text('Negative marking: −${_fmt(s.deducted)}',
                    textAlign: TextAlign.center, style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5)),
              ],
            ]),
          ),
          const SizedBox(height: 18),
          Coach(
            pose: pose,
            text: line,
            action: Wrap(spacing: 8, runSpacing: 8, children: [
              FilledButton.icon(
                style: FilledButton.styleFrom(minimumSize: const Size(0, 46)),
                onPressed: () => Navigator.of(context).pushReplacement(
                  MaterialPageRoute(builder: (_) => QuizTakeScreen(bundle: widget.bundle)),
                ),
                icon: const Icon(Icons.replay_rounded, size: 18),
                label: const Text('Try again'),
              ),
            ]),
          ),
          const SizedBox(height: 14),
          _saveBanner(),
          if (topics.length > 1) ...[
            const SizedBox(height: 20),
            const RcHeading('By topic'),
            Container(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 6),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(Radii.card), boxShadow: Brand.softShadow),
              child: Column(children: [
                for (final (t, r, n) in topics) QuizScoreBar(label: t, right: r, total: n),
              ]),
            ),
          ],
          const SizedBox(height: 20),
          RcHeading('Check your answers',
              trailing: Text('Tap to open', style: rcHand(size: 14, color: Brand.inkSoft))),
          for (var i = 0; i < widget.bundle.questions.length; i++) ...[
            _ReviewCard(index: i, q: widget.bundle.questions[i], chosen: widget.answers[widget.bundle.questions[i].id]),
            const SizedBox(height: 10),
          ],
          const SizedBox(height: 8),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Done'),
          ),
        ],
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
          Icon(Icons.cloud_done_outlined, size: 18, color: Color(0xFF027A48)),
          SizedBox(width: 8),
          Text('Score saved to your account', style: TextStyle(color: Color(0xFF027A48), fontWeight: FontWeight.w700)),
        ]),
      _SaveState.failed => Row(children: [
          const Icon(Icons.error_outline, size: 18, color: Brand.red),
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
      'Right' => (rcGood, Brand.greenBg, Icons.check_rounded),
      'Wrong' => (rcLow, Brand.redBg, Icons.close_rounded),
      _ => (Brand.grey, Brand.greyBg, Icons.remove_rounded),
    };
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: Brand.softShadow,
      ),
      clipBehavior: Clip.antiAlias,
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          shape: const Border(),
          collapsedShape: const Border(),
          tilePadding: const EdgeInsets.fromLTRB(12, 4, 12, 4),
          leading: Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
            child: Icon(icon, color: fg, size: 22),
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
                    i == correct ? Icons.check_circle_rounded : (i == chosen ? Icons.cancel_rounded : Icons.circle_outlined),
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
                  const Icon(Icons.lightbulb_outline_rounded, size: 18, color: Brand.accentInk),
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
