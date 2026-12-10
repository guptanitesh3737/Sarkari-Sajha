import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/quiz.dart';

/// Test settings from the website's quiz page: shuffle questions / options, and
/// the question language (EN, EN + नेपाली, नेपाली). Saved on the device.
class QuizPrefs extends ChangeNotifier {
  QuizPrefs._();
  static final QuizPrefs instance = QuizPrefs._();

  bool shuffleQuestions = false;
  bool shuffleOptions = false;

  /// 'en' | 'both' | 'np'
  String langMode = 'both';
  bool _loaded = false;

  Future<void> load() async {
    if (_loaded) return;
    final p = await SharedPreferences.getInstance();
    shuffleQuestions = p.getBool('quiz.shuffleQ') ?? false;
    shuffleOptions = p.getBool('quiz.shuffleO') ?? false;
    langMode = p.getString('quiz.lang') ?? 'both';
    _loaded = true;
    notifyListeners();
  }

  Future<void> update({bool? questions, bool? options, String? lang}) async {
    shuffleQuestions = questions ?? shuffleQuestions;
    shuffleOptions = options ?? shuffleOptions;
    langMode = lang ?? langMode;
    notifyListeners();
    final p = await SharedPreferences.getInstance();
    await p.setBool('quiz.shuffleQ', shuffleQuestions);
    await p.setBool('quiz.shuffleO', shuffleOptions);
    await p.setString('quiz.lang', langMode);
  }
}

/// A bundle prepared for one sitting, plus how to map answers back for the server.
class PreparedQuiz {
  PreparedQuiz(this.bundle, this._orders);
  final QuizBundle bundle;

  /// Question id → option order (new index → original index), for shuffled options.
  final Map<String, List<int>> _orders;

  /// Answers in the server's (original) option order.
  Map<String, int> toServer(Map<String, int> answers) => {
        for (final e in answers.entries) e.key: _orders[e.key]?[e.value] ?? e.value,
      };

  static PreparedQuiz prepare(QuizBundle b, {required bool questions, required bool options, Random? rnd}) {
    final r = rnd ?? Random();
    final orders = <String, List<int>>{};
    var qs = [...b.questions];
    if (questions) qs.shuffle(r);
    if (options) {
      qs = [
        for (final q in qs)
          if (q.type == 'true_false' || q.options.length < 2)
            q
          else
            () {
              final order = List<int>.generate(q.options.length, (i) => i)..shuffle(r);
              orders[q.id] = order;
              return q.reordered(order);
            }(),
      ];
    }
    return PreparedQuiz(QuizBundle(set: b.set, questions: qs), orders);
  }
}
