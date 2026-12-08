import 'package:material_ui/material_ui.dart';

import '../config.dart';
import '../models/user.dart';
import '../services/api.dart';
import '../services/auth.dart';
import '../theme.dart';
import '../widgets/common.dart';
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
          appBar: AppBar(title: Text(user == null ? 'Account' : 'Profile')),
          body: user == null
              ? ListView(children: const [AuthForm(), _Links()])
              : _SignedInProfile(key: ValueKey(user.uid)),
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

  Future<void> _edit() async {
    final updated = await Navigator.of(context).push<UserProfile>(
      MaterialPageRoute(builder: (_) => _EditProfileScreen(profile: _profile!)),
    );
    if (updated != null && mounted) {
      setState(() => _profile = updated);
      AuthService.instance.updateDisplayName(updated.name);
      showSnack(context, 'Profile updated');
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
    final initials = (name ?? user.email).trim().isEmpty ? '?' : (name ?? user.email).trim()[0].toUpperCase();

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: Brand.ink,
                  child: Text(initials,
                      style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w700)),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(name ?? 'Add your name',
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Brand.ink)),
                    const SizedBox(height: 2),
                    Text(user.email, style: const TextStyle(color: Brand.inkSoft)),
                  ]),
                ),
              ]),
            ),
          ),
          const SizedBox(height: 12),
          if (p == null && _error == null)
            const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator())),
          if (_error != null)
            Card(
              child: ListTile(
                leading: const Icon(Icons.cloud_off_rounded),
                title: const Text('Could not load profile'),
                subtitle: Text(_error.toString()),
                trailing: TextButton(onPressed: _load, child: const Text('Retry')),
              ),
            ),
          if (p != null)
            SectionCard(
              title: 'Details',
              icon: Icons.badge_outlined,
              child: Column(children: [
                _Row('Phone', p.phone),
                _Row('Province', p.province),
                _Row('District', p.district),
                _Row('Qualification', p.qualificationLevel),
                _Row('Field of study', p.fieldOfStudy),
                _Row('Preferred exam', p.preferredExam),
                const SizedBox(height: 8),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: _edit,
                    icon: const Icon(Icons.edit_outlined, size: 18),
                    label: const Text('Edit profile'),
                  ),
                ),
              ]),
            ),
          const SizedBox(height: 12),
          const _Links(padded: false),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(foregroundColor: Brand.red),
            onPressed: _signOut,
            icon: const Icon(Icons.logout_rounded, size: 18),
            label: const Text('Sign out'),
          ),
        ],
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row(this.label, this.value);
  final String label;
  final String? value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(children: [
        SizedBox(width: 120, child: Text(label, style: const TextStyle(color: Brand.inkSoft))),
        Expanded(
          child: Text(value ?? 'Not set',
              textAlign: TextAlign.right,
              style: TextStyle(
                color: value == null ? Brand.inkSoft : Brand.ink,
                fontWeight: value == null ? FontWeight.w400 : FontWeight.w600,
              )),
        ),
      ]),
    );
  }
}

class _Links extends StatelessWidget {
  const _Links({this.padded = true});
  final bool padded;

  @override
  Widget build(BuildContext context) {
    final card = Card(
      child: Column(children: [
        _link(context, Icons.public_rounded, 'Open the website', AppConfig.siteUrl),
        const Divider(height: 1),
        _link(context, Icons.info_outline_rounded, 'About SarkariSajha', AppConfig.aboutUrl),
        const Divider(height: 1),
        _link(context, Icons.privacy_tip_outlined, 'Privacy policy', AppConfig.privacyUrl),
        const Divider(height: 1),
        _link(context, Icons.gavel_outlined, 'Terms of use', AppConfig.termsUrl),
        const Divider(height: 1),
        _link(context, Icons.mail_outline_rounded, 'Contact', AppConfig.contactUrl),
      ]),
    );
    return padded ? Padding(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), child: card) : card;
  }

  Widget _link(BuildContext context, IconData icon, String label, String url) => ListTile(
        leading: Icon(icon, color: Brand.inkSoft),
        title: Text(label),
        trailing: const Icon(Icons.open_in_new_rounded, size: 18, color: Brand.inkSoft),
        onTap: () => openUrl(context, url),
      );
}

class _EditProfileScreen extends StatefulWidget {
  const _EditProfileScreen({required this.profile});
  final UserProfile profile;

  @override
  State<_EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<_EditProfileScreen> {
  final _form = GlobalKey<FormState>();
  late final _name = TextEditingController(text: widget.profile.name);
  late final _phone = TextEditingController(text: widget.profile.phone);
  late final _district = TextEditingController(text: widget.profile.district);
  late final _field = TextEditingController(text: widget.profile.fieldOfStudy);
  late final _exam = TextEditingController(text: widget.profile.preferredExam);
  late String? _province = _provinces.contains(widget.profile.province) ? widget.profile.province : null;
  late String? _qual = _qualifications.contains(widget.profile.qualificationLevel) ? widget.profile.qualificationLevel : null;
  bool _busy = false;

  static const _provinces = [
    'Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim',
  ];
  static const _qualifications = [
    'SEE/SLC', '+2 High School', 'Bachelor Degree', 'Master Degree', 'MPhil/PhD',
  ];

  @override
  void dispose() {
    for (final c in [_name, _phone, _district, _field, _exam]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    try {
      final updated = await Api.instance.updateProfile({
        'name': _name.text.trim(),
        'phone': _phone.text.trim(),
        'district': _district.text.trim(),
        'fieldOfStudy': _field.text.trim(),
        'preferredExam': _exam.text.trim(),
        if (_province != null) 'province': _province,
        if (_qual != null) 'qualificationLevel': _qual,
      });
      if (mounted) Navigator.of(context).pop(updated);
    } catch (e) {
      if (mounted) showSnack(context, e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Edit profile')),
      body: Form(
        key: _form,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          TextFormField(
            controller: _name,
            textCapitalization: TextCapitalization.words,
            decoration: const InputDecoration(labelText: 'Full name'),
            validator: (v) => (v ?? '').trim().isEmpty ? 'Enter your name' : null,
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _phone,
            keyboardType: TextInputType.phone,
            decoration: const InputDecoration(labelText: 'Phone'),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: _province,
            decoration: const InputDecoration(labelText: 'Province'),
            items: [for (final p in _provinces) DropdownMenuItem(value: p, child: Text(p))],
            onChanged: (v) => setState(() => _province = v),
          ),
          const SizedBox(height: 12),
          TextFormField(controller: _district, decoration: const InputDecoration(labelText: 'District')),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: _qual,
            decoration: const InputDecoration(labelText: 'Highest qualification'),
            items: [for (final q in _qualifications) DropdownMenuItem(value: q, child: Text(q))],
            onChanged: (v) => setState(() => _qual = v),
          ),
          const SizedBox(height: 12),
          TextFormField(controller: _field, decoration: const InputDecoration(labelText: 'Field of study')),
          const SizedBox(height: 12),
          TextFormField(
            controller: _exam,
            decoration: const InputDecoration(labelText: 'Preferred exam (e.g. Nayab Subba)'),
          ),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: _busy ? null : _save,
            child: _busy
                ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white))
                : const Text('Save changes'),
          ),
        ]),
      ),
    );
  }
}
