import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../config.dart';
import '../models/user.dart';
import '../services/api.dart';
import '../services/attempts.dart';
import '../services/auth.dart';
import '../theme.dart';
import '../widgets/bubbles.dart';
import '../widgets/common.dart';
import '../widgets/profile_hero.dart';
import '../widgets/profile_progress.dart';
import '../widgets/report_card.dart';
import '../widgets/sky.dart';
import '../widgets/test_history.dart';
import 'auth_screen.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: AuthService.instance,
      builder: (context, _) {
        final user = AuthService.instance.user;
        return Scaffold(
          backgroundColor: Colors.transparent,
          body: SafeArea(
            bottom: false,
            child: Column(children: [
              const TopBar(),
              Expanded(
                child: user == null
                    ? ListView(padding: const EdgeInsets.only(bottom: 120), children: const [AuthForm(), _Links()])
                    : _SignedInProfile(key: ValueKey(user.uid)),
              ),
            ]),
          ),
        );
      },
    );
  }
}

class _SignedInProfile extends StatefulWidget {
  const _SignedInProfile({super.key});

  @override
  State<_SignedInProfile> createState() => _SignedInProfileState();
}

class _SignedInProfileState extends State<_SignedInProfile> {
  UserProfile? _profile;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final p = await Api.instance.profile();
      if (!mounted) return;
      setState(() => _profile = p);
      if (p.name != null && p.name != AuthService.instance.user?.displayName) {
        AuthService.instance.updateDisplayName(p.name);
      }
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  static const _provinces = ['Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim'];
  static const _qualifications = ['SEE/SLC', '+2 High School', 'Bachelor Degree', 'Master Degree', 'MPhil/PhD'];

  /// Opens a bottom sheet that edits one field, then saves just that key.
  Future<void> _editField(_Field f) async {
    final p = _profile;
    if (p == null) return;
    final value = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _FieldSheet(field: f, initial: f.read(p)),
    );
    if (value == null || !mounted) return;
    try {
      final updated = await Api.instance.updateProfile({f.key: value});
      if (!mounted) return;
      setState(() => _profile = updated);
      if (f.key == 'name') AuthService.instance.updateDisplayName(updated.name);
      showSnack(context, 'Saved');
    } catch (e) {
      if (mounted) showSnack(context, e.toString());
    }
  }

  Future<void> _signOut() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign out?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Sign out')),
        ],
      ),
    );
    if (ok == true) await AuthService.instance.signOut();
  }

  @override
  Widget build(BuildContext context) {
    final user = AuthService.instance.user!;
    final p = _profile;
    final name = p?.name ?? user.displayName;
    final source = (name ?? user.email).trim();
    final initials = source.isEmpty
        ? '?'
        : source.split(RegExp(r'\s+')).take(2).map((w) => w.isEmpty ? '' : w[0].toUpperCase()).join();

    final fields = [
      p?.name,
      p?.phone,
      p?.province,
      p?.district,
      p?.qualificationLevel,
      p?.fieldOfStudy,
      p?.preferredExam,
    ];
    final pct = p == null
        ? null
        : (fields.where((v) => v != null && v.trim().isNotEmpty).length * 100 / fields.length).round();
    final nudge = p == null
        ? null
        : _Field.all
              .where((f) => f.nudge != null)
              .firstWhere((f) => (f.read(p) ?? '').trim().isEmpty, orElse: () => _Field.none);
    final facts = [
      p?.fieldOfStudy ?? _shortQual(p?.qualificationLevel),
      p?.province,
      p?.district,
    ].whereType<String>().where((s) => s.trim().isNotEmpty).toList();

    return RefreshIndicator(
      onRefresh: () => Future.wait([_load(), AttemptStore.instance.refresh()]),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 120),
        children: [
          const PageTitle(lead: 'My', mark: 'profile'),
          const SizedBox(height: 6),
          ProfileHero(
            initials: initials,
            name: name ?? 'Your name',
            email: user.email,
            percent: pct,
            facts: facts,
            nudge: nudge == null || nudge == _Field.none ? null : nudge.nudge,
            onEditName: () => _editField(_Field.name),
            onNudge: nudge == null || nudge == _Field.none ? null : () => _editField(nudge),
          ),
          const SizedBox(height: 22),
          const ProfileProgress(),
          const SizedBox(height: 22),
          const TestHistorySection(),
          const SizedBox(height: 10),
          const RcHeading('My details'),
          if (p == null && _error == null)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            ),
          if (_error != null) ...[
            RowGroup(
              children: [
                ListTile(
                  leading: const Icon(LucideIcons.cloudOff),
                  title: const Text('Could not load profile'),
                  subtitle: Text(_error.toString(), maxLines: 3, overflow: TextOverflow.ellipsis),
                  trailing: TextButton(onPressed: _load, child: const Text('Retry')),
                ),
              ],
            ),
            const SizedBox(height: 24),
          ],
          if (p != null)
            for (final group in _Field.groups) ...[
              ProfileFieldCard(
                title: group.title,
                tint: group.tint,
                icon: group.icon,
                filled: group.fields.where((f) => (f.read(p) ?? '').trim().isNotEmpty).length,
                total: group.fields.length,
                children: [
                  for (final f in group.fields) ValueRow(label: f.label, value: f.display(p), onTap: () => _editField(f)),
                ],
              ),
              const SizedBox(height: 14),
            ],
          const SizedBox(height: 10),
          const _Links(padded: false),
          const SizedBox(height: 24),
          RowGroup(
            children: [ValueRow(label: 'Sign out', danger: true, onTap: _signOut)],
          ),
        ],
      ),
    );
  }

  static String? _shortQual(String? q) => switch (q) {
    'Bachelor Degree' => "Bachelor's",
    'Master Degree' => "Master's",
    '+2 High School' => '+2',
    _ => q,
  };
}

/// An editable profile field: its API key, label, and how it is edited.
class _Field {
  const _Field(
    this.key,
    this.label,
    this.read, {
    this.why,
    this.nudge,
    this.options,
    this.keyboard,
    this.required = false,
  });
  final String key;
  final String label;
  final String? Function(UserProfile) read;
  final String? why;
  final String? nudge;
  final List<String>? options;
  final TextInputType? keyboard;
  final bool required;

  String? display(UserProfile p) {
    final v = read(p);
    if (key == 'qualificationLevel') return _SignedInProfileState._shortQual(v);
    if (key == 'preferredExam' && v != null) return v.replaceFirst(RegExp(r'^Lok Sewa \(PSC\) - '), '');
    return v;
  }

  static final none = _Field('', '', (_) => null);
  static final name = _Field(
    'name',
    'Full name',
    (p) => p.name,
    why: 'As it appears on your certificates.',
    required: true,
  );
  static final phone = _Field(
    'phone',
    'Phone number',
    (p) => p.phone,
    why: 'Only you and our team can see it.',
    nudge: 'Add your phone number so we can reach you about deadlines.',
    keyboard: TextInputType.phone,
  );
  static final province = _Field(
    'province',
    'Province',
    (p) => p.province,
    why: 'Pradesh Lok Sewa vacancies favour permanent residents.',
    options: _SignedInProfileState._provinces,
  );
  static final district = _Field(
    'district',
    'District',
    (p) => p.district,
    why: 'We use this to show vacancies posted near you.',
    nudge: 'Add your district so I can show vacancies posted near you.',
  );
  static final qualification = _Field(
    'qualificationLevel',
    'Qualification',
    (p) => p.qualificationLevel,
    why: 'Decides which vacancies you are eligible for.',
    options: _SignedInProfileState._qualifications,
  );
  static final field = _Field(
    'fieldOfStudy',
    'Field of study',
    (p) => p.fieldOfStudy,
    why: 'For example Statistics, Management, Civil Engineering.',
    nudge: 'Add your field of study to see jobs that match your degree.',
  );
  static final exam = _Field(
    'preferredExam',
    'Target exam',
    (p) => p.preferredExam,
    why: 'For example Nayab Subba or Section Officer.',
    nudge: 'Tell me which exam you are preparing for.',
  );

  static final all = [district, field, phone, exam, name, province, qualification];
  static final groups = <_Group>[
    _Group('About me', [name, phone], const Color(0xFFFFEEF3), icon: LucideIcons.user),
    _Group('Where I live', [province, district], const Color(0xFFE4F3E6), icon: LucideIcons.house),
    _Group('My study', [qualification, field], const Color(0xFFE8F1FA), icon: LucideIcons.graduationCap),
    _Group('My exam goal', [exam], const Color(0xFFFCEBE0), icon: LucideIcons.target),
  ];
}

class _Group {
  const _Group(this.title, this.fields, this.tint, {this.icon});
  final String title;
  final List<_Field> fields;
  final Color tint;
  final IconData? icon;
}

class _FieldSheet extends StatefulWidget {
  const _FieldSheet({required this.field, this.initial});
  final _Field field;
  final String? initial;

  @override
  State<_FieldSheet> createState() => _FieldSheetState();
}

class _FieldSheetState extends State<_FieldSheet> {
  late final _text = TextEditingController(text: widget.initial);
  late String? _choice = widget.field.options?.contains(widget.initial) == true ? widget.initial : null;
  String? _error;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _save() {
    final f = widget.field;
    final v = f.options != null ? _choice : _text.text.trim();
    if ((v == null || v.isEmpty) && (f.required || f.options != null)) {
      setState(() => _error = f.options != null ? 'Choose one.' : 'Enter your ${f.label.toLowerCase()}.');
      return;
    }
    Navigator.pop(context, v ?? '');
  }

  @override
  Widget build(BuildContext context) {
    final f = widget.field;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            f.label,
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700, letterSpacing: -0.3, color: Brand.ink),
          ),
          if (f.why != null) ...[
            const SizedBox(height: 4),
            Text(f.why!, style: const TextStyle(fontSize: 13, color: Brand.inkSoft)),
          ],
          const SizedBox(height: 16),
          if (f.options != null)
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final o in f.options!)
                  BubbleChip(
                    _SignedInProfileState._shortQual(o) ?? o,
                    selected: _choice == o,
                    icon: _choice == o ? LucideIcons.check : null,
                    onTap: () => setState(() => _choice = o),
                  ),
              ],
            )
          else
            TextField(
              controller: _text,
              autofocus: true,
              keyboardType: f.keyboard,
              textCapitalization: f.keyboard == null ? TextCapitalization.words : TextCapitalization.none,
              onSubmitted: (_) => _save(),
              decoration: InputDecoration(hintText: f.label),
            ),
          if (_error != null) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: const BoxDecoration(
                color: Brand.redBg,
                borderRadius: BorderRadius.only(
                  topLeft: Radius.circular(Radii.bubble),
                  topRight: Radius.circular(Radii.bubble),
                  bottomRight: Radius.circular(Radii.bubble),
                  bottomLeft: Radius.circular(Radii.tail),
                ),
              ),
              child: Text(_error!, style: const TextStyle(color: Brand.red, fontSize: 13)),
            ),
          ],
          const SizedBox(height: 20),
          Row(
            children: [
              Expanded(
                child: FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: Brand.sky100, foregroundColor: Brand.ink),
                  onPressed: () => Navigator.pop(context),
                  child: const Text('Cancel'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: FilledButton(onPressed: _save, child: const Text('Save')),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Links extends StatelessWidget {
  const _Links({this.padded = true});
  final bool padded;

  @override
  Widget build(BuildContext context) {
    final group = RowGroup(
      label: 'About',
      children: [
        _link(context, LucideIcons.globe, 'Open the website', AppConfig.siteUrl),
        _link(context, LucideIcons.info, 'About SarkariSajha', AppConfig.aboutUrl),
        _link(context, LucideIcons.shield, 'Privacy policy', AppConfig.privacyUrl),
        _link(context, LucideIcons.gavel, 'Terms of use', AppConfig.termsUrl),
        _link(context, LucideIcons.mail, 'Contact', AppConfig.contactUrl),
      ],
    );
    return padded ? Padding(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), child: group) : group;
  }

  Widget _link(BuildContext context, IconData icon, String label, String url) => ListTile(
    shape: const RoundedRectangleBorder(),
    leading: Icon(icon, color: Brand.inkSoft, size: 20),
    title: Text(label, style: const TextStyle(fontSize: 14, color: Brand.ink)),
    trailing: const Icon(LucideIcons.externalLink, size: 16, color: Brand.inkFaint),
    onTap: () => openUrl(context, url),
  );
}
