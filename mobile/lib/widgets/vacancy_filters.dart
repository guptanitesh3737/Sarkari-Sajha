import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../services/api.dart';
import '../theme.dart';
import 'bubbles.dart';
import 'sky.dart';

/// Vacancy types shown as chips (website VacancyList `VACANCY_TYPES`).
List<(String, String, IconData)> get vacancyTypes => [
      ('Lok Sewa (PSC)', tr('Lok Sewa', 'लोक सेवा'), LucideIcons.landmark),
      ('Teacher Service (TSC)', tr('Teaching', 'शिक्षक सेवा'), LucideIcons.school),
      ('Banking & Finance', tr('Banking', 'बैंकिङ'), LucideIcons.banknote),
      ('Security Forces', tr('Security forces', 'सुरक्षा निकाय'), LucideIcons.shield),
      ('Health Services', tr('Health', 'स्वास्थ्य'), LucideIcons.heartPulse),
      ('Provincial Lok Sewa', tr('Provincial', 'प्रदेश लोक सेवा'), LucideIcons.map),
      ('Local Level (Nagarpalika)', tr('Local level', 'स्थानीय तह'), LucideIcons.building2),
      ('Public Corporation', tr('Corporations', 'संस्थान'), LucideIcons.factory),
      ('IT & Engineering', tr('IT & Engineering', 'आईटी तथा इन्जिनियरिङ'), LucideIcons.cpu),
    ];

const provinces = ['Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim'];
const qualifications = ['SEE/SLC', '+2 High School', 'Bachelor Degree', 'Master Degree', 'MPhil/PhD'];

List<(String, String)> get _subjects => [
      ('Administration', tr('Administration', 'प्रशासन')),
      ('Computer', tr('Computer & IT', 'कम्प्युटर तथा सूचना प्रविधि')),
      ('Engineering', tr('Engineering', 'इन्जिनियरिङ')),
      ('Statistics', tr('Statistics & economics', 'तथ्याङ्क तथा अर्थशास्त्र')),
      ('Health', tr('Health & nursing', 'स्वास्थ्य तथा नर्सिङ')),
      ('Agriculture', tr('Agriculture & forestry', 'कृषि तथा वन')),
      ('Banking', tr('Banking & accounts', 'बैंकिङ तथा लेखा')),
      ('Law', tr('Law', 'कानुन')),
      ('Education', tr('Education', 'शिक्षा')),
    ];

List<(String, String)> get _levels => [
      ('Officer', tr('Officer (level 7–8)', 'अधिकृत (तह ७–८)')),
      ('Non-Gazetted', tr('Assistant / Nasu (level 4–5)', 'सहायक / नासु (तह ४–५)')),
      ('Khari', tr('Kharidar', 'खरिदार')),
      ('Technical', tr('Technical', 'प्राविधिक')),
      ('Uniformed', tr('Security (ASI / Inspector)', 'सुरक्षा (असई / निरीक्षक)')),
    ];

List<(String, String)> get _sorts => [
      ('deadline_soonest', tr('Closing soon', 'छिटो म्याद')),
      ('newest', tr('Newest', 'नयाँ')),
      ('most_viewed', tr('Popular', 'लोकप्रिय')),
      ('most_saved', tr('Most saved', 'धेरै सुरक्षित')),
    ];

/// The website's "Choose what you want" filter panel as a bottom sheet.
/// Returns the new query, or null when dismissed.
Future<VacancyQuery?> showVacancyFilters(
  BuildContext context, {
  required VacancyQuery query,
  required bool openTab,
  List<String> districts = const [],
  List<String> organizations = const [],
}) =>
    showModalBottomSheet<VacancyQuery>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => _FilterSheet(query: query, openTab: openTab, districts: districts, organizations: organizations),
    );

class _FilterSheet extends StatefulWidget {
  const _FilterSheet({required this.query, required this.openTab, required this.districts, required this.organizations});
  final VacancyQuery query;
  final bool openTab;
  final List<String> districts;
  final List<String> organizations;

  @override
  State<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<_FilterSheet> {
  late VacancyQuery _q = widget.query;

  Widget _group(String title, List<(String?, String)> options, String? value, ValueChanged<String?> pick) => Padding(
        padding: const EdgeInsets.only(bottom: 18),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Brand.inkSoft)),
          const SizedBox(height: 8),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final (id, label) in options)
              BubbleChip(label, selected: value == id, icon: value == id ? LucideIcons.check : null, onTap: () => setState(() => pick(id))),
          ]),
        ]),
      );

  @override
  Widget build(BuildContext context) {
    final all = tr('All', 'सबै');
    final districts = {'Kathmandu', 'Lalitpur', 'Kaski', 'Morang', 'Chitwan', 'Rupandehi', 'Dhanusha', ...widget.districts}.toList();
    final orgs = {'PSC', 'TSC', 'NRB', 'Nepal Bank', 'Nepal Police', ...widget.organizations}.toList();
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.85,
      maxChildSize: 0.95,
      builder: (context, scroll) => Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 12, 8),
          child: Row(children: [
            const Icon(LucideIcons.slidersHorizontal, size: 20),
            const SizedBox(width: 8),
            Expanded(child: Text(tr('Choose what you want', 'आफूलाई चाहिने छान्नुहोस्'), style: Fonts.display(19, weight: FontWeight.w600))),
            TextButton(
              onPressed: () => setState(() => _q = VacancyQuery(category: _q.category)),
              child: Text(tr('Clear all', 'सबै हटाउनुहोस्')),
            ),
          ]),
        ),
        Expanded(
          child: ListView(controller: scroll, padding: const EdgeInsets.fromLTRB(20, 4, 20, 12), children: [
            _group(tr('Sort by', 'क्रम'), _sorts, _q.sortBy ?? 'deadline_soonest', (v) => _q = _q.copyWith(sortBy: v)),
            _group(tr('Province', 'प्रदेश'), [(null, all), for (final p in provinces) (p, p)], _q.province,
                (v) => _q = _q.copyWith(province: v)),
            _group(tr('District', 'जिल्ला'), [(null, all), for (final d in districts) (d, d)], _q.district,
                (v) => _q = _q.copyWith(district: v)),
            _group(tr('Qualification', 'न्यूनतम योग्यता'), [(null, all), for (final q in qualifications) (q, q)], _q.qualification,
                (v) => _q = _q.copyWith(qualification: v)),
            _group(tr('Subject', 'विषय'), [(null, all), for (final s in _subjects) (s.$1, s.$2)], _q.subject,
                (v) => _q = _q.copyWith(subject: v)),
            _group(tr('Job level', 'तह / श्रेणी'), [(null, all), for (final l in _levels) (l.$1, l.$2)], _q.jobLevel,
                (v) => _q = _q.copyWith(jobLevel: v)),
            if (widget.openTab)
              _group(
                  tr('Deadline', 'म्याद'),
                  [(null, tr('Any deadline', 'सबै म्याद')), ('week', tr('Closing in 7 days', '७ दिनभित्र')), ('month', tr('Closing in 30 days', '३० दिनभित्र'))],
                  _q.within,
                  (v) => _q = _q.copyWith(within: v)),
            _group(tr('Organization', 'निकाय'), [(null, all), for (final o in orgs) (o, o)], _q.organization,
                (v) => _q = _q.copyWith(organization: v)),
          ]),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 6, 20, 12),
            child: InkPill(label: tr('Show jobs', 'जागिर देखाउनुहोस्'), expand: true, height: 52, onTap: () => Navigator.pop(context, _q)),
          ),
        ),
      ]),
    );
  }
}
