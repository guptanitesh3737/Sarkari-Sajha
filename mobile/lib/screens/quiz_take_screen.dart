import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import '../services/api.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/question_origin.dart';
import '../widgets/sign_in_gate.dart';
import 'quiz_result_screen.dart';

/// One question at a time, with progress and an optional countdown.
/// Members only: signed-out users see the sign-in card and nothing loads.
class QuizTakeScreen extends StatelessWidget {
  const QuizTakeScreen({super.key, required QuizBundle this.bundle}) : quizId = null;
  const QuizTakeScreen.byId(String this.quizId, {super.key}) : bundle = null;

  final QuizBundle? bundle;
  final String? quizId;

  @override
  Widget build(BuildContext context) {
    final b = bundle;
    final exam = b?.set.examProfile;
    return MembersOnly(
      artAsset: exam == null ? null : 'assets/exams/$exam.png',
      title: 'Quiz',
      child: _QuizTake(bundle: b, quizId: quizId),
    );
  }
}

class _QuizTake extends StatefulWidget {
  const _QuizTake({this.bundle, this.quizId});

  final QuizBundle? bundle;
  final String? quizId;

  @override
  State<_QuizTake> createState() => _QuizTakeScreenState();
}

class _QuizTakeScreenState extends State<_QuizTake> {
  QuizBundle? _bundle;
  Object? _error;
  int _index = 0;
  final Map<String, int> _answers = {};
  final Stopwatch _watch = Stopwatch();
  Timer? _ticker;
  int? _secondsLeft;

  @override
  void initState() {
    super.initState();
    if (widget.bundle != null) {
      _start(widget.bundle!);
    } else {
      _load();
    }
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final b = await Api.instance.quiz(widget.quizId!);
      if (mounted) _start(b);
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  void _start(QuizBundle b) {
    setState(() => _bundle = b);
    _watch.start();
    final mins = b.set.timeLimitMinutes;
    if (mins != null && mins > 0 && b.questions.isNotEmpty) {
      _secondsLeft = mins * 60;
      _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
        if (!mounted) return;
        setState(() => _secondsLeft = (_secondsLeft ?? 0) - 1);
        if ((_secondsLeft ?? 1) <= 0) {
          _ticker?.cancel();
          _finish(timeUp: true);
        }
      });
    }
  }

  void _finish({bool timeUp = false}) {
    _ticker?.cancel();
    _watch.stop();
    final b = _bundle!;
    Navigator.of(context).pushReplacement(MaterialPageRoute(
      builder: (_) => QuizResultScreen(
        bundle: b,
        answers: Map.of(_answers),
        timeTakenSeconds: _watch.elapsed.inSeconds,
        timeUp: timeUp,
      ),
    ));
  }

  Future<void> _confirmSubmit() async {
    final b = _bundle!;
    final unanswered = b.questions.length - _answers.length;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Submit quiz?'),
        content: Text(unanswered > 0
            ? 'You have $unanswered unanswered ${unanswered == 1 ? 'question' : 'questions'}. Unanswered questions get no marks.'
            : 'You have answered every question.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep going')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Submit')),
        ],
      ),
    );
    if (ok == true && mounted) _finish();
  }

  Future<bool> _confirmExit() async {
    if (_answers.isEmpty) return true;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Leave quiz?'),
        content: const Text('Your answers will be lost.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Stay')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Leave')),
        ],
      ),
    );
    return ok == true;
  }

  String _clock(int s) {
    final v = s < 0 ? 0 : s;
    return '${(v ~/ 60).toString().padLeft(2, '0')}:${(v % 60).toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final b = _bundle;
    if (b == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Quiz')),
        body: _error != null ? ErrorView(error: _error!, onRetry: _load) : const SkeletonList(count: 3),
      );
    }
    if (b.questions.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: Text(b.set.title)),
        body: const MessageView(
          icon: Icons.quiz_outlined,
          character: 'sleep',
          title: 'No questions yet',
          message: 'This set has no published questions. Try another set.',
        ),
      );
    }

    final q = b.questions[_index];
    final selected = _answers[q.id];
    final last = _index == b.questions.length - 1;
    final lowTime = _secondsLeft != null && _secondsLeft! <= 60;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final nav = Navigator.of(context);
        if (await _confirmExit()) nav.pop();
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text('Question ${_index + 1} of ${b.questions.length}'),
          actions: [
            if (_secondsLeft != null)
              Padding(
                padding: const EdgeInsets.only(right: 12),
                child: Center(
                  child: Pill(
                    _clock(_secondsLeft!),
                    icon: Icons.timer_outlined,
                    fg: lowTime ? Brand.red : Brand.ink,
                    bg: lowTime ? Brand.redBg : Brand.sky100,
                  ),
                ),
              ),
          ],
          bottom: PreferredSize(
            preferredSize: const Size.fromHeight(4),
            child: LinearProgressIndicator(
              value: (_index + 1) / b.questions.length,
              minHeight: 4,
              backgroundColor: Brand.sky100,
              color: Brand.sky500,
            ),
          ),
        ),
        body: ListView(
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 24),
          children: [
            if (q.topic != null) ...[
              Align(alignment: Alignment.centerLeft, child: Pill(q.topic!, fg: Brand.inkSoft, bg: Brand.sky50)),
              const SizedBox(height: 12),
            ],
            Text(q.text,
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: Brand.ink, height: 1.4)),
            if (q.textNp != null && q.textNp != q.text) ...[
              const SizedBox(height: 6),
              Text(q.textNp!, style: const TextStyle(fontSize: 15, color: Brand.inkSoft, height: 1.4)),
            ],
            if (q.hasOrigin) ...[
              const SizedBox(height: 10),
              Align(alignment: Alignment.centerLeft, child: QuestionOriginTag(question: q)),
            ],
            const SizedBox(height: 20),
            for (var i = 0; i < q.options.length; i++) ...[
              _OptionTile(
                letter: String.fromCharCode(65 + i),
                text: q.options[i],
                subText: i < q.optionsNp.length && q.optionsNp[i] != q.options[i] ? q.optionsNp[i] : null,
                selected: selected == i,
                onTap: () => setState(() {
                  if (_answers[q.id] == i) {
                    _answers.remove(q.id);
                  } else {
                    _answers[q.id] = i;
                  }
                }),
              ),
              const SizedBox(height: 10),
            ],
          ],
        ),
        bottomNavigationBar: SafeArea(
          child: Container(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
            decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: Brand.border))),
            child: Row(children: [
              OutlinedButton(
                onPressed: _index == 0 ? null : () => setState(() => _index--),
                child: const Text('Previous'),
              ),
              const Spacer(),
              Text('${_answers.length}/${b.questions.length} answered',
                  style: const TextStyle(color: Brand.inkSoft, fontSize: 12.5)),
              const Spacer(),
              FilledButton(
                onPressed: last ? _confirmSubmit : () => setState(() => _index++),
                child: Text(last ? 'Submit' : 'Next'),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

class _OptionTile extends StatelessWidget {
  const _OptionTile({
    required this.letter,
    required this.text,
    this.subText,
    required this.selected,
    required this.onTap,
  });
  final String letter;
  final String text;
  final String? subText;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? Brand.sky50 : Colors.white,
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: selected ? Brand.sky500 : Brand.border, width: selected ? 1.6 : 1),
          ),
          child: Row(children: [
            Container(
              width: 30,
              height: 30,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: selected ? Brand.ink : Brand.sky50,
              ),
              child: Text(letter,
                  style: TextStyle(fontWeight: FontWeight.w700, color: selected ? Colors.white : Brand.ink)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(text, style: const TextStyle(fontSize: 15, color: Brand.ink, height: 1.35)),
                if (subText != null)
                  Text(subText!, style: const TextStyle(fontSize: 13, color: Brand.inkSoft)),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}
