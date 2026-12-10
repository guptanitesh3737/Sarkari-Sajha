import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/vacancy.dart';
import '../services/api.dart';
import '../theme.dart';
import 'bubbles.dart';
import 'report_card.dart';
import 'sky.dart';

/// "Report a mistake" on a notice (website: VacancyReportModal).
Future<void> showReportSheet(BuildContext context, Vacancy v) => showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => _ReportSheet(v: v),
    );

class _ReportSheet extends StatefulWidget {
  const _ReportSheet({required this.v});
  final Vacancy v;

  @override
  State<_ReportSheet> createState() => _ReportSheetState();
}

class _ReportSheetState extends State<_ReportSheet> {
  static List<(String, String)> get _reasons => [
        ('incorrect_info', tr('Incorrect information', 'गलत विवरण')),
        ('wrong_deadline', tr('Wrong deadline date', 'गलत म्याद मिति')),
        ('wrong_qualification', tr('Wrong qualification level', 'गलत योग्यता तह')),
        ('broken_official_link', tr('Official link does not open', 'आधिकारिक फाराम लिङ्क नखुलेको')),
        ('expired_vacancy', tr('Expired but still shown open', 'म्याद सकिएको विज्ञापन')),
        ('duplicate_vacancy', tr('Duplicate notice', 'दोहोरिएको विज्ञापन')),
        ('other', tr('Something else', 'अन्य समस्या')),
      ];

  String _type = 'incorrect_info';
  final _text = TextEditingController();
  bool _busy = false;
  bool _done = false;
  String? _error;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_text.text.trim().isEmpty) {
      setState(() => _error = tr('Tell us what is wrong.', 'के गलत छ लेख्नुहोस्।'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await Api.instance.reportVacancy(widget.v.id, reportType: _type, description: _text.text.trim());
      if (!mounted) return;
      setState(() => _done = true);
      await Future<void>.delayed(const Duration(milliseconds: 1800));
      if (mounted) Navigator.of(context).pop();
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
      child: _done
          ? Padding(
              padding: const EdgeInsets.symmetric(vertical: 24),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Image.asset('assets/characters/cheer.png', width: 120, height: 120),
                const SizedBox(height: 8),
                RcSay(
                  child: Text(
                    tr('Thank you! Our editors will check the official notice and fix it.',
                        'धन्यवाद! हाम्रो सम्पादक मण्डलले मूल सूचना रुजु गरी सच्याउनेछ।'),
                    textAlign: TextAlign.center,
                    style: rcHand(size: 18),
                  ),
                ),
              ]),
            )
          : SingleChildScrollView(
              child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(children: [
                  Container(
                    width: 42,
                    height: 42,
                    decoration: BoxDecoration(color: const Color(0xFFFFE4E6), borderRadius: BorderRadius.circular(14)),
                    child: const Icon(LucideIcons.flag, size: 20, color: Color(0xFFBE123C)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(tr('Report a mistake', 'गल्ती रिपोर्ट'), style: Fonts.display(20, weight: FontWeight.w600)),
                      Text(widget.v.title,
                          maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, color: Brand.inkSoft)),
                    ]),
                  ),
                ]),
                const SizedBox(height: 16),
                Text(tr('What is wrong?', 'के गलत छ?'), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Brand.inkSoft)),
                const SizedBox(height: 8),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final (id, label) in _reasons)
                    BubbleChip(label,
                        selected: _type == id, icon: _type == id ? LucideIcons.check : null, onTap: () => setState(() => _type = id)),
                ]),
                const SizedBox(height: 16),
                TextField(
                  controller: _text,
                  minLines: 3,
                  maxLines: 6,
                  maxLength: 2000,
                  decoration: InputDecoration(
                    hintText: tr('For example: the deadline on the official notice is 15 Poush.',
                        'जस्तै: आधिकारिक सूचनामा म्याद पुस १५ छ।'),
                  ),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 6),
                  Text(_error!, style: const TextStyle(color: Brand.red, fontSize: 13)),
                ],
                const SizedBox(height: 12),
                InkPill(
                  label: _busy ? tr('Sending…', 'पठाउँदै…') : tr('Send report', 'रिपोर्ट पठाउनुहोस्'),
                  icon: LucideIcons.send,
                  expand: true,
                  height: 52,
                  onTap: _busy ? null : _send,
                ),
              ]),
            ),
    );
  }
}
