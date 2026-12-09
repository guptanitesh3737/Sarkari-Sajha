import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import '../services/api.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/question_origin.dart';
import '../widgets/quiz_bits.dart';
import '../widgets/report_card.dart';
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
  int _totalSeconds = 0;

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
      _totalSeconds = mins * 60;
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
    final total = b.questions.length;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final nav = Navigator.of(context);
        if (await _confirmExit()) nav.pop();
      },
      child: Scaffold(
        appBar: AppBar(
          titleSpacing: 4,
          title: Text.rich(
            TextSpan(children: [
              TextSpan(text: 'Question ${_index + 1}', style: const TextStyle(fontWeight: FontWeight.w800)),
              TextSpan(text: ' of $total', style: const TextStyle(color: Brand.inkSoft, fontWeight: FontWeight.w600)),
            ]),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          actions: [
            if (_secondsLeft != null)
              Padding(
                padding: const EdgeInsets.only(right: 12),
                child: Center(child: QuizTimer(secondsLeft: _secondsLeft!, totalSeconds: _totalSeconds)),
              ),
          ],
          bottom: PreferredSize(
            preferredSize: const Size.fromHeight(52),
            child: Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: QuizPalette(
                count: total,
                current: _index,
                isAnswered: (i) => _answers.containsKey(b.questions[i].id),
                onTap: (i) => setState(() => _index = i),
              ),
            ),
          ),
        ),
        body: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
          children: [
            RcPaper(
              tape: null,
              padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Wrap(spacing: 6, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(color: Brand.ink, borderRadius: BorderRadius.circular(99)),
                    child: Text('Q${_index + 1}', style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w800)),
                  ),
                  if (q.topic != null) Pill(q.topic!, fg: Brand.inkSoft, bg: Brand.sky50),
                ]),
                const SizedBox(height: 12),
                Text(q.text, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w700, color: Brand.ink, height: 1.45)),
                if (q.textNp != null && q.textNp != q.text) ...[
                  const SizedBox(height: 8),
                  Text(q.textNp!, style: const TextStyle(fontSize: 16, color: Brand.inkSoft, height: 1.45)),
                ],
                if (q.hasOrigin) ...[
                  const SizedBox(height: 12),
                  Align(alignment: Alignment.centerLeft, child: QuestionOriginTag(question: q)),
                ],
              ]),
            ),
            const SizedBox(height: 18),
            Padding(
              padding: const EdgeInsets.only(left: 4, bottom: 10),
              child: Text(selected == null ? 'Tap your answer' : 'Tap again to clear', style: rcHand(size: 15, color: Brand.inkSoft)),
            ),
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
              const SizedBox(height: 12),
            ],
          ],
        ),
        bottomNavigationBar: SafeArea(
          child: Container(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
            decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: Brand.border))),
            child: Row(children: [
              SizedBox(
                height: 52,
                child: OutlinedButton(
                  style: OutlinedButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 14)),
                  onPressed: _index == 0 ? null : () => setState(() => _index--),
                  child: const Row(mainAxisSize: MainAxisSize.min, children: [
                    Icon(Icons.chevron_left_rounded, size: 20),
                    Text('Back'),
                  ]),
                ),
              ),
              Expanded(
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Text('${_answers.length}/$total', style: rcBig(18)),
                  const Text('answered', style: TextStyle(color: Brand.inkSoft, fontSize: 11.5)),
                ]),
              ),
              SizedBox(
                height: 52,
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: last ? rcGood : Brand.ink,
                    padding: const EdgeInsets.symmetric(horizontal: 22),
                    textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                  onPressed: last ? _confirmSubmit : () => setState(() => _index++),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    Text(last ? 'Submit' : 'Next'),
                    const SizedBox(width: 2),
                    Icon(last ? Icons.check_rounded : Icons.chevron_right_rounded, size: 20),
                  ]),
                ),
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
    final radius = BorderRadius.circular(20);
    return AnimatedContainer(
      duration: const Duration(milliseconds: 160),
      decoration: BoxDecoration(
        borderRadius: radius,
        boxShadow: selected ? const [BoxShadow(color: Brand.ink, offset: Offset(3, 3))] : Brand.softShadow,
      ),
      child: Material(
        color: selected ? const Color(0xFFFFF7ED) : Colors.white,
        borderRadius: radius,
        child: InkWell(
          borderRadius: radius,
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 62),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              borderRadius: radius,
              border: Border.all(color: selected ? Brand.ink : Brand.border, width: selected ? 2 : 1.2),
            ),
            child: Row(children: [
              Container(
                width: 38,
                height: 38,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: selected ? rcOrange : Brand.sky50,
                ),
                child: selected
                    ? const Icon(Icons.check_rounded, color: Colors.white, size: 22)
                    : Text(letter, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: Brand.ink)),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(text,
                      style: TextStyle(
                          fontSize: 16.5, color: Brand.ink, height: 1.35, fontWeight: selected ? FontWeight.w700 : FontWeight.w500)),
                  if (subText != null) ...[
                    const SizedBox(height: 2),
                    Text(subText!, style: const TextStyle(fontSize: 14, color: Brand.inkSoft, height: 1.3)),
                  ],
                ]),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}
