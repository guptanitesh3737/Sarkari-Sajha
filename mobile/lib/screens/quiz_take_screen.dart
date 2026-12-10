import 'dart:async';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/quiz.dart';
import '../services/api.dart';
import '../services/quiz_prefs.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/question_origin.dart';
import '../widgets/quiz_bits.dart';
import '../widgets/report_card.dart';
import '../widgets/sign_in_gate.dart';
import '../widgets/sky.dart';
import '../widgets/syllabus_parts.dart' show SylBar;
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
      title: tr('this quiz', 'यो क्विज'),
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
  QuizBundle? _original;
  PreparedQuiz? _prepared;
  Object? _error;
  int _index = 0;
  final Map<String, int> _answers = {};
  final Set<String> _flags = {};
  final _prefs = QuizPrefs.instance;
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

  void _start(QuizBundle original) {
    final prep = PreparedQuiz.prepare(original, questions: _prefs.shuffleQuestions, options: _prefs.shuffleOptions);
    final b = prep.bundle;
    setState(() {
      _original = original;
      _prepared = prep;
      _bundle = b;
    });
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
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) => QuizResultScreen(
          bundle: b,
          answers: Map.of(_answers),
          serverAnswers: _prepared!.toServer(_answers),
          retryBundle: _original,
          timeTakenSeconds: _watch.elapsed.inSeconds,
          timeUp: timeUp,
        ),
      ),
    );
  }

  Future<void> _confirmSubmit() async {
    final b = _bundle!;
    final unanswered = b.questions.length - _answers.length;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(tr('Submit quiz?', 'परीक्षा बुझाउने?')),
        content: Text(
          [
            unanswered > 0
                ? tr(
                    'You have $unanswered unanswered ${unanswered == 1 ? 'question' : 'questions'}. Unanswered questions get no marks.',
                    '${trNum(unanswered)} प्रश्नको उत्तर दिनुभएको छैन। उत्तर नदिएका प्रश्नमा अंक हुँदैन।',
                  )
                : tr('You have answered every question.', 'तपाईंले सबै प्रश्नको उत्तर दिनुभयो।'),
            if (_flags.isNotEmpty) tr('${_flags.length} flagged for review.', '${trNum(_flags.length)} प्रश्न पुनः हेर्न चिन्हित।'),
          ].join(' '),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(tr('Keep going', 'जारी राख्नुहोस्'))),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(tr('Submit', 'बुझाउनुहोस्'))),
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
        title: Text(tr('Leave quiz?', 'परीक्षा छोड्ने?')),
        content: Text(tr('Your answers will be lost.', 'तपाईंका उत्तर हराउनेछन्।')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(tr('Stay', 'बस्नुहोस्'))),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(tr('Leave', 'छोड्नुहोस्'))),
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
        appBar: AppBar(title: Text(tr('Quiz', 'क्विज'))),
        body: _error != null ? ErrorView(error: _error!, onRetry: _load) : const SkeletonList(count: 3),
      );
    }
    if (b.questions.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: Text(b.set.title)),
        body: MessageView(
          icon: LucideIcons.fileQuestion,
          character: 'sleep',
          title: tr('No questions yet', 'अहिले प्रश्न छैनन्'),
          message: tr(
            'This set has no published questions. Try another set.',
            'यो सेटमा प्रकाशित प्रश्न छैनन्। अर्को सेट प्रयास गर्नुहोस्।',
          ),
        ),
      );
    }

    final q = b.questions[_index];
    final selected = _answers[q.id];
    final last = _index == b.questions.length - 1;
    final total = b.questions.length;
    final flagged = _flags.contains(q.id);
    final hasNp = q.textNp != null && q.textNp != q.text;
    final mode = hasNp ? _prefs.langMode : 'en';
    final showEn = mode != 'np';
    final showNp = hasNp && mode != 'en';
    String? npOpt(int i) => i < q.optionsNp.length && q.optionsNp[i] != q.options[i] ? q.optionsNp[i] : null;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final nav = Navigator.of(context);
        if (await _confirmExit()) nav.pop();
      },
      child: Scaffold(
        backgroundColor: Brand.canvas,
        body: SkyBackground(
          child: SafeArea(
            child: Column(
              children: [
                // Floating bar: exit, timer ring, title, Submit, time bar.
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(8, 10, 12, 12),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.96),
                      borderRadius: BorderRadius.circular(24),
                      boxShadow: floatShadow,
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          children: [
                            IconButton(
                              tooltip: tr('Leave test', 'परीक्षा छोड्नुहोस्'),
                              onPressed: () async {
                                final nav = Navigator.of(context);
                                if (await _confirmExit()) nav.pop();
                              },
                              icon: const Icon(LucideIcons.x, size: 22),
                            ),
                            if (_secondsLeft != null) ...[
                              QuizTimer(secondsLeft: _secondsLeft!, totalSeconds: _totalSeconds, size: 52),
                              const SizedBox(width: 10),
                            ],
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  if (_secondsLeft != null && _secondsLeft! <= 60)
                                    Text(
                                      tr('Hurry, time is almost up!', 'छिटो गर्नुहोस्, समय सकिँदैछ!'),
                                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFFE11D48)),
                                    ),
                                  Text(
                                    b.set.title,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: Fonts.display(15, weight: FontWeight.w600, height: 1.25, spacing: -0.1),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            InkPill(label: tr('Submit', 'बुझाउनुहोस्'), height: 44, fontSize: 14, onTap: _confirmSubmit),
                          ],
                        ),
                        if (_secondsLeft != null) ...[
                          const SizedBox(height: 10),
                          Padding(
                            padding: const EdgeInsets.only(left: 4),
                            child: QuizTimerBar(secondsLeft: _secondsLeft!, totalSeconds: _totalSeconds),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(16, 18, 16, 32),
                    children: [
                      RcPaper(
                        tape: null,
                        padding: const EdgeInsets.fromLTRB(20, 20, 20, 20),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.baseline,
                              textBaseline: TextBaseline.alphabetic,
                              children: [
                                Text(tr('Question', 'प्रश्न'), style: rcHand(size: 15, color: const Color(0xFFC2410C))),
                                const SizedBox(width: 6),
                                Text(trNum(_index + 1), style: Fonts.display(26, height: 1, spacing: 0)),
                                const SizedBox(width: 5),
                                Text('/ ${trNum(total)}', style: const TextStyle(fontSize: 15, color: Brand.slate400)),
                              ],
                            ),
                            if (hasNp) ...[
                              const SizedBox(height: 10),
                              Align(
                                alignment: Alignment.centerLeft,
                                child: _LangSwitch(
                                  value: mode,
                                  onChanged: (m) => setState(() => _prefs.update(lang: m)),
                                ),
                              ),
                            ],
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                if (q.topic != null)
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                                    decoration: BoxDecoration(color: const Color(0xFFF0F9FF), borderRadius: BorderRadius.circular(99)),
                                    child: Text(
                                      q.topic!,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: Color(0xFF0C4A6E)),
                                    ),
                                  ),
                                if (q.hasOrigin) QuestionOriginTag(question: q),
                              ],
                            ),
                            const SizedBox(height: 16),
                            if (showEn) Text(q.text, style: Fonts.display(21, weight: FontWeight.w600, height: 1.35, spacing: -0.2)),
                            if (showNp) ...[
                              if (showEn) const SizedBox(height: 8),
                              Text(
                                q.textNp!,
                                style: showEn
                                    ? const TextStyle(fontSize: 18, color: Color(0xFF475569), height: 1.45)
                                    : Fonts.display(22, weight: FontWeight.w600, height: 1.45),
                              ),
                            ],
                            const SizedBox(height: 18),
                            for (var i = 0; i < q.options.length; i++) ...[
                              _OptionTile(
                                letter: String.fromCharCode(65 + i),
                                text: showEn ? q.options[i] : (npOpt(i) ?? q.options[i]),
                                subText: showEn && showNp ? npOpt(i) : null,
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
                            Padding(
                              padding: const EdgeInsets.only(left: 2, bottom: 12),
                              child: Text(
                                selected == null
                                    ? tr('Tap your answer', 'आफ्नो उत्तर थिच्नुहोस्')
                                    : tr('Tap it again to clear', 'हटाउन फेरि थिच्नुहोस्'),
                                style: rcHand(size: 15, color: Brand.inkSoft),
                              ),
                            ),
                            Row(
                              children: [
                                OutlinedButton(
                                  style: OutlinedButton.styleFrom(
                                    minimumSize: const Size(48, 48),
                                    padding: const EdgeInsets.symmetric(horizontal: 16),
                                    side: const BorderSide(color: Color(0xFFCBD5E1), width: 2),
                                  ),
                                  onPressed: _index == 0 ? null : () => setState(() => _index--),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(LucideIcons.chevronLeft, size: 18),
                                      const SizedBox(width: 2),
                                      Text(tr('Back', 'अघिल्लो')),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                // Flag for review (website: Flag / Flagged).
                                Semantics(
                                  button: true,
                                  selected: flagged,
                                  child: OutlinedButton(
                                    style: OutlinedButton.styleFrom(
                                      minimumSize: const Size(48, 48),
                                      padding: const EdgeInsets.symmetric(horizontal: 12),
                                      backgroundColor: flagged ? const Color(0xFFFEF3C7) : Colors.white,
                                      foregroundColor: flagged ? const Color(0xFFB45309) : Brand.ink,
                                      side: BorderSide(color: flagged ? const Color(0xFFF59E0B) : const Color(0xFFCBD5E1), width: 2),
                                    ),
                                    onPressed: () => setState(() => flagged ? _flags.remove(q.id) : _flags.add(q.id)),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(LucideIcons.flag, size: 16, color: flagged ? const Color(0xFFB45309) : Brand.ink),
                                        const SizedBox(width: 4),
                                        Text(flagged ? tr('Flagged', 'चिन्हित') : tr('Flag', 'चिन्ह')),
                                      ],
                                    ),
                                  ),
                                ),
                                const Spacer(),
                                last
                                    ? InkPill(
                                        label: tr('Submit', 'बुझाउनुहोस्'),
                                        icon: LucideIcons.check,
                                        color: const Color(0xFF059669),
                                        onTap: _confirmSubmit,
                                      )
                                    : InkPill(
                                        label: tr('Next', 'अर्को'),
                                        trailing: LucideIcons.chevronRight,
                                        onTap: () => setState(() => _index++),
                                      ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),
                      // All questions: answered count, bar and the dot palette.
                      Container(
                        padding: const EdgeInsets.all(20),
                        decoration: softCard(radius: 24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(tr('All questions', 'सबै प्रश्न'), style: Fonts.display(16, weight: FontWeight.w600)),
                                ),
                                Text(
                                  tr('${_answers.length} of $total answered', '${trNum(total)} मध्ये ${trNum(_answers.length)} उत्तर'),
                                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF475569)),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            SylBar(
                              value: total == 0 ? 0 : _answers.length / total,
                              color: Brand.ink,
                              height: 8,
                              track: const Color(0xFFF1F5F9),
                            ),
                            const SizedBox(height: 14),
                            Wrap(
                              spacing: 2,
                              runSpacing: 2,
                              children: [
                                for (var i = 0; i < total; i++)
                                  QuizDot(
                                    number: i + 1,
                                    answered: _answers.containsKey(b.questions[i].id),
                                    flagged: _flags.contains(b.questions[i].id),
                                    current: i == _index,
                                    onTap: () => setState(() => _index = i),
                                  ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            const QuizLegend(),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _OptionTile extends StatelessWidget {
  const _OptionTile({required this.letter, required this.text, this.subText, required this.selected, required this.onTap});
  final String letter;
  final String text;
  final String? subText;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(20);
    return Semantics(
      selected: selected,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        margin: const EdgeInsets.only(right: 3, bottom: 3),
        decoration: BoxDecoration(
          borderRadius: radius,
          boxShadow: selected ? const [BoxShadow(color: Brand.ink, offset: Offset(3, 3))] : null,
        ),
        child: Material(
          color: selected ? const Color(0xFFE4F2FC) : Colors.white,
          borderRadius: radius,
          child: InkWell(
            borderRadius: radius,
            onTap: onTap,
            child: Container(
              constraints: const BoxConstraints(minHeight: 62),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                borderRadius: radius,
                border: Border.all(color: selected ? Brand.ink : const Color(0xFFE4E9F0), width: 2),
              ),
              child: Row(
                children: [
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 150),
                    width: 36,
                    height: 36,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(shape: BoxShape.circle, color: selected ? Brand.ink : const Color(0xFFF1F5F9)),
                    child: Text(
                      letter,
                      style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: selected ? Colors.white : Brand.ink),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(text, style: const TextStyle(fontSize: 17, color: Brand.ink, height: 1.4)),
                        if (subText != null) ...[
                          const SizedBox(height: 2),
                          Text(subText!, style: const TextStyle(fontSize: 14.5, color: Color(0xFF475569), height: 1.35)),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// EN / EN + नेपाली / नेपाली switch for a question (website `questionLangMode`).
class _LangSwitch extends StatelessWidget {
  const _LangSwitch({required this.value, required this.onChanged});
  final String value;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) => Semantics(
    label: tr('Question language', 'प्रश्नको भाषा'),
    child: Container(
      padding: const EdgeInsets.all(2),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(99),
        border: Border.all(color: Brand.slate200, width: 2),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final (m, label) in const [('en', 'EN'), ('both', 'EN + नेपाली'), ('np', 'नेपाली')])
            Semantics(
              button: true,
              selected: value == m,
              child: GestureDetector(
                onTap: () => onChanged(m),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 150),
                  height: 34,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(color: value == m ? Brand.ink : Colors.transparent, borderRadius: BorderRadius.circular(99)),
                  child: Text(
                    label,
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: value == m ? Colors.white : const Color(0xFF475569),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    ),
  );
}
