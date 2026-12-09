import 'package:material_ui/material_ui.dart';

import '../models/json.dart';
import '../models/quiz.dart';
import '../services/api.dart';
import '../services/attempts.dart';
import '../services/auth.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/floating_art.dart';
import '../widgets/question_origin.dart';
import 'auth_screen.dart';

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

  @override
  Widget build(BuildContext context) {
    final s = _score;
    final set = widget.bundle.set;
    final passPct = set.passThreshold == null ? null : (set.passThreshold! * 100).round();
    final passed = _serverPassed ?? (passPct == null ? null : s.percentage >= passPct);
    final mins = widget.timeTakenSeconds ~/ 60, secs = widget.timeTakenSeconds % 60;

    return Scaffold(
      appBar: AppBar(title: const Text('Result')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          if (widget.timeUp)
            const Padding(
              padding: EdgeInsets.only(bottom: 12),
              child: Pill("Time's up: submitted automatically", fg: Brand.amber, bg: Brand.amberBg, icon: Icons.timer_off_outlined),
            ),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(children: [
                s.percentage >= 50
                    ? CharacterArt(
                        pose: 'cheer',
                        size: 130,
                        fallback: Image.asset('assets/illustrations/trophy.png', width: 110, height: 110))
                    : FloatingArt(child: Image.asset('assets/illustrations/trophy.png', width: 110, height: 110)),
                Text(
                  s.percentage >= 80
                      ? 'TREMENDOUS'
                      : s.percentage >= 60
                          ? 'GREAT WORK'
                          : s.percentage >= 40
                              ? 'GOOD EFFORT'
                              : 'KEEP GOING',
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, letterSpacing: 1.6, color: Brand.brand),
                ),
                const SizedBox(height: 4),
                Text(set.title,
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: Brand.inkSoft, fontSize: 13.5)),
                const SizedBox(height: 16),
                SizedBox(
                  width: 120,
                  height: 120,
                  child: Stack(fit: StackFit.expand, children: [
                    CircularProgressIndicator(
                      value: s.percentage / 100,
                      strokeWidth: 10,
                      backgroundColor: Brand.sky100,
                      color: passed == false ? Brand.red : Brand.sky500,
                    ),
                    Center(
                      child: Column(mainAxisSize: MainAxisSize.min, children: [
                        Text('${s.percentage}%',
                            style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: Brand.ink)),
                        Text('${_fmt(s.score)} / ${s.total}',
                            style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5)),
                      ]),
                    ),
                  ]),
                ),
                const SizedBox(height: 14),
                if (passed != null)
                  Pill(
                    passed ? 'Passed${passPct != null ? ' (pass mark $passPct%)' : ''}' : 'Below pass mark${passPct != null ? ' ($passPct%)' : ''}',
                    fg: passed ? const Color(0xFF027A48) : Brand.red,
                    bg: passed ? Brand.greenBg : Brand.redBg,
                  ),
                const SizedBox(height: 16),
                Row(children: [
                  _Stat('Correct', '${s.correct}', const Color(0xFF027A48)),
                  _Stat('Wrong', '${s.incorrect}', Brand.red),
                  _Stat('Skipped', '${s.skipped}', Brand.inkSoft),
                  _Stat('Time', '${mins}m ${secs}s', Brand.ink),
                ]),
                if (s.deducted > 0) ...[
                  const SizedBox(height: 10),
                  Text('Negative marking: −${_fmt(s.deducted)}',
                      style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5)),
                ],
              ]),
            ),
          ),
          const SizedBox(height: 10),
          _saveBanner(),
          const SizedBox(height: 16),
          const Text('Review answers', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: Brand.ink)),
          const SizedBox(height: 10),
          for (var i = 0; i < widget.bundle.questions.length; i++) ...[
            _ReviewCard(index: i, q: widget.bundle.questions[i], chosen: widget.answers[widget.bundle.questions[i].id]),
            const SizedBox(height: 10),
          ],
          const SizedBox(height: 8),
          FilledButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Done')),
        ],
      ),
    );
  }

  Widget _saveBanner() {
    return switch (_save) {
      _SaveState.idle || _SaveState.saving => const Row(children: [
          SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
          SizedBox(width: 8),
          Text('Saving your score…', style: TextStyle(color: Brand.inkSoft)),
        ]),
      _SaveState.saved => const Row(children: [
          Icon(Icons.cloud_done_outlined, size: 18, color: Color(0xFF027A48)),
          SizedBox(width: 8),
          Text('Score saved to your account', style: TextStyle(color: Brand.inkSoft)),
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

class _Stat extends StatelessWidget {
  const _Stat(this.label, this.value, this.color);
  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) => Expanded(
        child: Column(children: [
          Text(value, style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: color)),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(fontSize: 12, color: Brand.inkSoft)),
        ]),
      );
}

class _ReviewCard extends StatelessWidget {
  const _ReviewCard({required this.index, required this.q, required this.chosen});
  final int index;
  final QuizQuestion q;
  final int? chosen;

  @override
  Widget build(BuildContext context) {
    final correct = q.correctIndex;
    final status = chosen == null ? 'Skipped' : (chosen == correct ? 'Correct' : 'Wrong');
    final (fg, bg) = switch (status) {
      'Correct' => (const Color(0xFF027A48), Brand.greenBg),
      'Wrong' => (Brand.red, Brand.redBg),
      _ => (Brand.grey, Brand.greyBg),
    };
    return Card(
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          shape: const Border(),
          title: Text('${index + 1}. ${q.text}',
              style: const TextStyle(fontWeight: FontWeight.w600, color: Brand.ink, fontSize: 14.5, height: 1.35)),
          subtitle: Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Wrap(
              spacing: 6,
              runSpacing: 6,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Pill(status, fg: fg, bg: bg),
                if (q.hasOrigin) QuestionOriginTag(question: q),
              ],
            ),
          ),
          expandedCrossAxisAlignment: CrossAxisAlignment.start,
          childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          children: [
            for (var i = 0; i < q.options.length; i++)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(children: [
                  Icon(
                    i == correct
                        ? Icons.check_circle_rounded
                        : (i == chosen ? Icons.cancel_rounded : Icons.circle_outlined),
                    size: 18,
                    color: i == correct ? const Color(0xFF12B76A) : (i == chosen ? Brand.red : Brand.border),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(q.options[i],
                        style: TextStyle(
                          color: Brand.ink,
                          fontWeight: i == correct ? FontWeight.w600 : FontWeight.w400,
                        )),
                  ),
                ]),
              ),
            if (q.explanation != null) ...[
              const SizedBox(height: 6),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: Brand.sky50, borderRadius: BorderRadius.circular(16)),
                child: Text(q.explanation!, style: const TextStyle(color: Brand.ink, height: 1.45)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
