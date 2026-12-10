import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../services/api.dart';
import '../theme.dart';
import '../widgets/bubbles.dart';
import '../widgets/report_card.dart';
import '../widgets/sky.dart';

/// Send feedback and the short beta survey (website: BetaFeedbackModal).
class FeedbackScreen extends StatefulWidget {
  const FeedbackScreen({super.key, this.survey = false});
  final bool survey;

  @override
  State<FeedbackScreen> createState() => _FeedbackScreenState();
}

class _FeedbackScreenState extends State<FeedbackScreen> {
  late bool _survey = widget.survey;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Brand.canvas,
      body: SkyBackground(
        child: SafeArea(
          bottom: false,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 40),
            children: [
              Align(alignment: Alignment.centerLeft, child: BackPill(label: tr('Back', 'पछाडि'))),
              const SizedBox(height: 18),
              PageTitle(
                lead: tr('Help us', 'हामीलाई'),
                mark: tr('improve', 'सुधार्न मद्दत'),
                sub: tr('Tell us what works, what is broken and what you want next. We read every message.',
                    'के राम्रो छ, के बिग्रियो र के चाहिन्छ भन्नुहोस्। हामी हरेक सन्देश पढ्छौं।'),
              ),
              const SizedBox(height: 18),
              Row(children: [
                for (final (s, label, icon) in [
                  (false, tr('Feedback', 'प्रतिक्रिया'), LucideIcons.messageSquare),
                  (true, tr('Beta survey', 'बेटा सर्वेक्षण'), LucideIcons.clipboardList),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: InkPill(
                      label: label,
                      icon: icon,
                      height: 42,
                      fontSize: 14,
                      color: _survey == s ? Brand.ink : Colors.white,
                      fg: _survey == s ? Colors.white : Brand.ink,
                      onTap: () => setState(() => _survey = s),
                    ),
                  ),
              ]),
              const SizedBox(height: 18),
              RcPaper(
                tape: const Color(0xFFBFE0F7),
                padding: const EdgeInsets.fromLTRB(18, 22, 18, 20),
                child: _survey ? const _SurveyForm() : const _FeedbackForm(),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Widget _label(String t) => Padding(
      padding: const EdgeInsets.only(bottom: 8, top: 4),
      child: Text(t, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Brand.inkSoft)),
    );

Widget _thanks(String text) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Column(children: [
        Image.asset('assets/characters/cheer.png', width: 120, height: 120),
        const SizedBox(height: 8),
        RcSay(child: Text(text, textAlign: TextAlign.center, style: rcHand(size: 18))),
      ]),
    );

class _FeedbackForm extends StatefulWidget {
  const _FeedbackForm();

  @override
  State<_FeedbackForm> createState() => _FeedbackFormState();
}

class _FeedbackFormState extends State<_FeedbackForm> {
  static List<(String, String, IconData)> get _types => [
        ('general_feedback', tr('General', 'सामान्य'), LucideIcons.messageSquare),
        ('bug_report', tr('Something is broken', 'समस्या / बग'), LucideIcons.bug),
        ('feature_request', tr('New idea', 'नयाँ सुविधा'), LucideIcons.sparkles),
        ('wrong_vacancy_info', tr('Wrong job details', 'गलत विज्ञापन विवरण'), LucideIcons.triangleAlert),
        ('incorrect_quiz_question', tr('Quiz question error', 'प्रश्नोत्तर त्रुटि'), LucideIcons.award),
      ];

  String _type = 'general_feedback';
  int _rating = 5;
  final _title = TextEditingController();
  final _body = TextEditingController();
  bool _busy = false, _done = false;
  String? _error;

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_title.text.trim().isEmpty || _body.text.trim().isEmpty) {
      setState(() => _error = tr('Add a short title and some details.', 'छोटो शीर्षक र विवरण लेख्नुहोस्।'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await Api.instance.sendFeedback(type: _type, title: _title.text.trim(), description: _body.text.trim(), rating: _rating);
      if (mounted) setState(() => _done = true);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_done) {
      return _thanks(tr('Thank you! Your feedback reached our team.', 'धन्यवाद! तपाईंको प्रतिक्रिया हाम्रो टोलीमा पुग्यो।'));
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _label(tr('What is it about?', 'केबारे हो?')),
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (final (id, label, icon) in _types)
          BubbleChip(label, icon: _type == id ? LucideIcons.check : icon, selected: _type == id, onTap: () => setState(() => _type = id)),
      ]),
      const SizedBox(height: 16),
      _label(tr('How do you like SarkariSajha?', 'सरकारी साझा कस्तो लाग्यो?')),
      Row(children: [
        for (var i = 1; i <= 5; i++)
          IconButton(
            tooltip: '$i',
            onPressed: () => setState(() => _rating = i),
            icon: Icon(LucideIcons.star, size: 30, color: i <= _rating ? rcOrange : Brand.slate300),
          ),
      ]),
      const SizedBox(height: 8),
      _label(tr('Title', 'शीर्षक')),
      TextField(controller: _title, maxLength: 200, decoration: InputDecoration(hintText: tr('One line', 'एक लाइन'))),
      _label(tr('Details', 'विवरण')),
      TextField(
        controller: _body,
        minLines: 4,
        maxLines: 8,
        maxLength: 5000,
        decoration: InputDecoration(hintText: tr('What happened, or what would help you?', 'के भयो, वा के कुराले मद्दत गर्छ?')),
      ),
      if (_error != null) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(_error!, style: const TextStyle(color: Brand.red))),
      const SizedBox(height: 6),
      InkPill(
        label: _busy ? tr('Sending…', 'पठाउँदै…') : tr('Send feedback', 'प्रतिक्रिया पठाउनुहोस्'),
        icon: LucideIcons.send,
        expand: true,
        height: 52,
        onTap: _busy ? null : _send,
      ),
    ]);
  }
}

class _SurveyForm extends StatefulWidget {
  const _SurveyForm();

  @override
  State<_SurveyForm> createState() => _SurveyFormState();
}

class _SurveyFormState extends State<_SurveyForm> {
  // Same keys and choice values as the website's survey, so admin reports line up.
  final _text = <String, TextEditingController>{
    for (final k in ['q1_purpose', 'q2_most_useful_feature', 'q3_confusing_parts', 'q7_weekly_return_reason', 'q8_biggest_problem', 'q10_improve_first'])
      k: TextEditingController(),
  };
  final _choice = <String, String>{
    'q4_found_relevant_vacancy': 'Yes - Matched perfectly',
    'q5_used_quiz': 'Yes - Completed full timed sets',
    'q6_ai_assistant_helpful': 'Did not use AI assistant',
    'q9_recommend_rating': '10 - Extremely Likely',
  };
  bool _busy = false, _done = false;
  String? _error;

  @override
  void dispose() {
    for (final c in _text.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _send() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await Api.instance.sendSurvey({for (final e in _text.entries) e.key: e.value.text.trim(), ..._choice});
      if (mounted) setState(() => _done = true);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _q(String n, String q, Widget field) => Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text('${trNum(n)}. $q', style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, color: Brand.ink, height: 1.35)),
          const SizedBox(height: 8),
          field,
        ]),
      );

  Widget _field(String k) => TextField(controller: _text[k], minLines: 1, maxLines: 4);

  Widget _choices(String k, List<(String, String)> opts) => Wrap(spacing: 8, runSpacing: 8, children: [
        for (final (v, label) in opts)
          BubbleChip(label, selected: _choice[k] == v, icon: _choice[k] == v ? LucideIcons.check : null, onTap: () => setState(() => _choice[k] = v)),
      ]);

  @override
  Widget build(BuildContext context) {
    if (_done) return _thanks(tr('Thank you for completing the survey!', 'सर्वेक्षण पूरा गर्नुभएकोमा धन्यवाद!'));
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _q('1', tr('What did you use SarkariSajha for?', 'सरकारी साझा के प्रयोजनका लागि प्रयोग गर्नुभयो?'), _field('q1_purpose')),
      _q('2', tr('What did you find most useful?', 'सबैभन्दा उपयोगी सुविधा कुन लाग्यो?'), _field('q2_most_useful_feature')),
      _q('3', tr('What was confusing?', 'कुन पक्ष बुझ्न कठिन लाग्यो?'), _field('q3_confusing_parts')),
      _q(
          '4',
          tr('Did you find a vacancy for your qualification?', 'आफ्नो योग्यता अनुसारको विज्ञापन भेट्नुभयो?'),
          _choices('q4_found_relevant_vacancy', [
            ('Yes - Matched perfectly', tr('Yes, easily', 'हो, सजिलै भेटियो')),
            ('Yes - But needed manual searching', tr('Yes, after searching', 'भेटियो तर खोज्नुपर्‍यो')),
            ('No - My field was not listed', tr('No, my field was missing', 'मेरो क्षेत्रको विज्ञापन थिएन')),
          ])),
      _q(
          '5',
          tr('Did you use the mock tests?', 'अनलाइन परीक्षा / क्विज प्रयोग गर्नुभयो?'),
          _choices('q5_used_quiz', [
            ('Yes - Completed full timed sets', tr('Yes, full timed sets', 'हो, समयसीमासहित पूरा गरें')),
            ('Yes - Tested a few questions', tr('A few questions', 'केही प्रश्न अभ्यास गरें')),
            ('No - Not yet', tr('Not yet', 'छैन')),
          ])),
      _q(
          '6',
          tr('Did the AI explanations help you?', 'एआई व्याख्याले मद्दत गर्‍यो?'),
          _choices('q6_ai_assistant_helpful', [
            ('Very helpful - Accurate citations', tr('Very helpful', 'धेरै उपयोगी')),
            ('Moderately helpful', tr('Somewhat', 'ठीकै')),
            ('Did not use AI assistant', tr('Did not use', 'प्रयोग गरिनँ')),
          ])),
      _q('7', tr('What would make you come back every week?', 'हरेक हप्ता फर्किन के कुराले प्रेरित गर्छ?'), _field('q7_weekly_return_reason')),
      _q('8', tr('What is the biggest problem?', 'सबैभन्दा ठूलो समस्या के देख्नुभयो?'), _field('q8_biggest_problem')),
      _q(
          '9',
          tr('Would you recommend us to a friend?', 'साथीहरूलाई सिफारिस गर्नुहुन्छ?'),
          _choices('q9_recommend_rating', [
            ('10 - Extremely Likely', tr('Surely', 'अवश्य')),
            ('8 - Likely', tr('Likely', 'सम्भवतः')),
            ('6 - Neutral', tr('Not sure', 'थाहा छैन')),
            ('4 - Unlikely', tr('Unlikely', 'सायद होइन')),
          ])),
      _q('10', tr('What should we improve first?', 'हामीले सर्वप्रथम के सुधार्नुपर्ला?'), _field('q10_improve_first')),
      if (_error != null) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(_error!, style: const TextStyle(color: Brand.red))),
      InkPill(
        label: _busy ? tr('Sending…', 'पठाउँदै…') : tr('Send answers', 'उत्तर पठाउनुहोस्'),
        icon: LucideIcons.send,
        expand: true,
        height: 52,
        onTap: _busy ? null : _send,
      ),
    ]);
  }
}
