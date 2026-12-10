import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:image_picker/image_picker.dart';

import '../config.dart';
import '../i18n.dart';
import '../models/user.dart';
import '../services/api.dart';
import '../services/attempts.dart';
import '../services/auth.dart';
import '../services/profile_store.dart';
import '../theme.dart';
import '../widgets/bubbles.dart';
import '../widgets/common.dart';
import '../widgets/profile_hero.dart';
import '../widgets/profile_progress.dart';
import '../widgets/report_card.dart';
import '../widgets/sky.dart';
import '../widgets/test_history.dart';
import '../widgets/vacancy_filters.dart';
import 'auth_screen.dart';
import 'feedback_screen.dart';
import '../widgets/push_ui.dart';
import 'my_jobs_screen.dart';
import 'notifications_screen.dart';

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
            child: Column(
              children: [
                const TopBar(),
                Expanded(
                  child: user == null
                      ? ListView(
                          padding: const EdgeInsets.only(bottom: 120),
                          children: const [
                            AuthForm(),
                            Padding(padding: EdgeInsets.fromLTRB(16, 0, 16, 16), child: LanguageCard()),
                            Padding(padding: EdgeInsets.fromLTRB(16, 0, 16, 16), child: NotificationSettingsCard()),
                            _Links(),
                          ],
                        )
                      : _SignedInProfile(key: ValueKey(user.uid)),
                ),
              ],
            ),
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
  bool? _verified;
  bool _photoBusy = false;

  @override
  void initState() {
    super.initState();
    _load();
    AuthService.instance.emailVerified().then((v) {
      if (mounted) setState(() => _verified = v);
    });
  }

  void _set(UserProfile p) {
    setState(() => _profile = p);
    ProfileStore.instance.set(p);
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final p = await Api.instance.profile();
      if (!mounted) return;
      _set(p);
      if (p.name != null && p.name != AuthService.instance.user?.displayName) {
        AuthService.instance.updateDisplayName(p.name);
      }
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _save(Map<String, dynamic> patch) async {
    try {
      final updated = await Api.instance.updateProfile(patch);
      if (!mounted) return;
      _set(updated);
      if (patch.containsKey('name')) AuthService.instance.updateDisplayName(updated.name);
      showSnack(context, tr('Saved', 'सुरक्षित भयो'));
    } catch (e) {
      if (mounted) showSnack(context, e.toString());
    }
  }

  /// Opens the editor for one field, then saves just that key.
  Future<void> _editField(_Field f) async {
    final p = _profile;
    if (p == null) return;
    switch (f.kind) {
      case _Kind.date:
        final cur = DateTime.tryParse(p.dateOfBirth ?? '');
        final now = DateTime.now();
        final d = await showDatePicker(
          context: context,
          initialDate: cur ?? DateTime(now.year - 22, 1, 1),
          firstDate: DateTime(now.year - 70),
          lastDate: DateTime(now.year - 14, now.month, now.day),
          helpText: tr('Date of birth (AD)', 'जन्म मिति (ई.सं.)'),
        );
        if (d == null || !mounted) return;
        final iso = '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
        var age = now.year - d.year;
        if (now.month < d.month || (now.month == d.month && now.day < d.day)) age--;
        await _save({'dateOfBirth': iso, 'age': age});
      case _Kind.multi:
        final picked = await showModalBottomSheet<List<String>>(
          context: context,
          isScrollControlled: true,
          builder: (_) => _CategorySheet(initial: p.preferredCategories),
        );
        if (picked == null || !mounted) return;
        await _save({'preferredCategories': picked});
      default:
        final value = await showModalBottomSheet<String>(
          context: context,
          isScrollControlled: true,
          builder: (_) => _FieldSheet(field: f, initial: f.read(p)),
        );
        if (value == null || !mounted) return;
        await _save({f.key: value});
    }
  }

  /// Website ProfileModal photo: pick, shrink to a 256 px WebP, upload.
  Future<void> _photoSheet() async {
    final has = (_profile?.photoUrl ?? '').isNotEmpty;
    final action = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(LucideIcons.image),
              title: Text(has ? tr('Change photo', 'फोटो बदल्नुहोस्') : tr('Add a photo', 'फोटो थप्नुहोस्')),
              onTap: () => Navigator.pop(ctx, 'pick'),
            ),
            if (has)
              ListTile(
                leading: const Icon(LucideIcons.trash2, color: Brand.red),
                title: Text(tr('Remove photo', 'फोटो हटाउनुहोस्'), style: const TextStyle(color: Brand.red)),
                onTap: () => Navigator.pop(ctx, 'remove'),
              ),
            ListTile(
              leading: const Icon(LucideIcons.pencil),
              title: Text(tr('Edit name', 'नाम सम्पादन')),
              onTap: () => Navigator.pop(ctx, 'name'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || action == null) return;
    if (action == 'name') return _editField(_Field.name);
    setState(() => _photoBusy = true);
    try {
      if (action == 'remove') {
        await Api.instance.removePhoto();
      } else {
        final file = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 1024, maxHeight: 1024);
        if (file == null) return;
        final webp = await FlutterImageCompress.compressWithList(
          await file.readAsBytes(),
          minWidth: 256,
          minHeight: 256,
          quality: 80,
          format: CompressFormat.webp,
        );
        if (webp.length > 200 * 1024) throw ApiException(tr('Photo is too large.', 'फोटो धेरै ठूलो भयो।'));
        await Api.instance.uploadPhoto(webp);
      }
      await _load();
      if (mounted) showSnack(context, tr('Photo updated', 'फोटो अद्यावधिक भयो'));
    } catch (e) {
      if (mounted) showSnack(context, e.toString());
    } finally {
      if (mounted) setState(() => _photoBusy = false);
    }
  }

  Future<void> _resendVerification() async {
    try {
      await AuthService.instance.sendVerificationEmail();
      if (mounted) {
        showSnack(context, tr('Verification email sent. Check your inbox.', 'प्रमाणीकरण इमेल पठाइयो। इनबक्स हेर्नुहोस्।'));
      }
    } catch (e) {
      if (mounted) showSnack(context, e.toString());
    }
  }

  Future<void> _signOut() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(tr('Sign out?', 'साइन आउट गर्ने?')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(tr('Cancel', 'रद्द'))),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(tr('Sign out', 'साइन आउट'))),
        ],
      ),
    );
    if (ok == true) await AuthService.instance.signOut();
  }

  void _push(Widget w) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => w));

  static String? _photo(String? url) {
    if (url == null || url.isEmpty) return null;
    if (url.startsWith('http')) return url;
    return Uri.parse(AppConfig.apiBase).resolve(url).toString();
  }

  @override
  Widget build(BuildContext context) {
    final user = AuthService.instance.user!;
    final p = _profile;
    final name = p?.name ?? user.displayName;
    final source = (name ?? user.email).trim();
    final initials = source.isEmpty ? '?' : source.split(RegExp(r'\s+')).take(2).map((w) => w.isEmpty ? '' : w[0].toUpperCase()).join();

    final fields = [p?.name, p?.phone, p?.province, p?.district, p?.qualificationLevel, p?.fieldOfStudy, p?.preferredExam];
    final pct = p == null ? null : (fields.where((v) => v != null && v.trim().isNotEmpty).length * 100 / fields.length).round();
    final nudge = p == null
        ? null
        : _Field.all.where((f) => f.nudge != null).firstWhere((f) => (f.read(p) ?? '').trim().isEmpty, orElse: () => _Field.none);
    final facts = [
      p?.fieldOfStudy ?? _shortQual(p?.qualificationLevel),
      p?.province,
      p?.district,
      if (p?.effectiveAge != null) tr('${p!.effectiveAge} yrs', '${trNum(p.effectiveAge!)} वर्ष'),
    ].whereType<String>().where((s) => s.trim().isNotEmpty).toList();

    return RefreshIndicator(
      onRefresh: () => Future.wait([_load(), AttemptStore.instance.refresh()]),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 120),
        children: [
          PageTitle(lead: tr('My', 'मेरो'), mark: tr('profile', 'प्रोफाइल')),
          const SizedBox(height: 6),
          Stack(
            children: [
              ProfileHero(
                initials: initials,
                name: name ?? tr('Your name', 'तपाईंको नाम'),
                email: user.email,
                percent: pct,
                facts: facts,
                photoUrl: _photo(p?.photoUrl),
                onPhoto: p == null ? null : _photoSheet,
                nudge: nudge == null || nudge == _Field.none ? null : nudge.nudge,
                onEditName: () => _editField(_Field.name),
                onNudge: nudge == null || nudge == _Field.none ? null : () => _editField(nudge),
              ),
              if (_photoBusy) const Positioned(left: 50, top: 60, child: CircularProgressIndicator()),
            ],
          ),
          if (_verified == false) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.fromLTRB(14, 10, 8, 10),
              decoration: BoxDecoration(color: Brand.amberBg, borderRadius: BorderRadius.circular(18)),
              child: Row(
                children: [
                  const Icon(LucideIcons.mailWarning, size: 20, color: Brand.amber),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      tr('Your email is not verified yet.', 'तपाईंको इमेल प्रमाणित भएको छैन।'),
                      style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Brand.ink),
                    ),
                  ),
                  TextButton(onPressed: _resendVerification, child: Text(tr('Send link', 'लिङ्क पठाउनुहोस्'))),
                ],
              ),
            ),
          ] else if (_verified == true) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                const Icon(LucideIcons.badgeCheck, size: 18, color: rcGood),
                const SizedBox(width: 6),
                Text(
                  tr('Email verified', 'इमेल प्रमाणित'),
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: rcGood),
                ),
              ],
            ),
          ],
          const SizedBox(height: 18),
          RowGroup(
            children: [
              _NavRow(
                icon: LucideIcons.bookmark,
                label: tr('My jobs', 'मेरा जागिर'),
                sub: tr('Saved, closing soon and picks for you', 'सुरक्षित, छिट्टै बन्द हुने र तपाईंका लागि'),
                onTap: () => _push(const MyJobsScreen()),
              ),
              _NavRow(icon: LucideIcons.bell, label: tr('Notifications', 'सूचनाहरू'), onTap: () => _push(const NotificationsScreen())),
              _NavRow(
                icon: LucideIcons.messageSquareHeart,
                label: tr('Send feedback', 'प्रतिक्रिया पठाउनुहोस्'),
                onTap: () => _push(const FeedbackScreen()),
              ),
            ],
          ),
          const SizedBox(height: 22),
          const ProfileProgress(),
          const SizedBox(height: 22),
          const TestHistorySection(),
          const SizedBox(height: 10),
          RcHeading(tr('My details', 'मेरो विवरण')),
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
                  title: Text(tr('Could not load profile', 'प्रोफाइल लोड भएन')),
                  subtitle: Text(_error.toString(), maxLines: 3, overflow: TextOverflow.ellipsis),
                  trailing: TextButton(onPressed: _load, child: Text(tr('Retry', 'पुनः प्रयास'))),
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
                children: [for (final f in group.fields) ValueRow(label: f.label, value: f.display(p), onTap: () => _editField(f))],
              ),
              const SizedBox(height: 14),
            ],
          const SizedBox(height: 10),
          const LanguageCard(),
          const SizedBox(height: 14),
          const NotificationSettingsCard(),
          const SizedBox(height: 14),
          const _Links(padded: false),
          const SizedBox(height: 24),
          RowGroup(
            children: [ValueRow(label: tr('Sign out', 'साइन आउट'), danger: true, onTap: _signOut)],
          ),
        ],
      ),
    );
  }

  static String? _shortQual(String? q) => switch (q) {
    'Bachelor Degree' => tr("Bachelor's", 'स्नातक'),
    'Master Degree' => tr("Master's", 'स्नातकोत्तर'),
    '+2 High School' => '+2',
    _ => q,
  };
}

class _NavRow extends StatelessWidget {
  const _NavRow({required this.icon, required this.label, this.sub, required this.onTap});
  final IconData icon;
  final String label;
  final String? sub;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    shape: const RoundedRectangleBorder(),
    minTileHeight: 56,
    leading: Container(
      width: 38,
      height: 38,
      decoration: const BoxDecoration(color: Brand.sky100, shape: BoxShape.circle),
      child: Icon(icon, size: 19, color: Brand.ink),
    ),
    title: Text(
      label,
      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Brand.ink),
    ),
    subtitle: sub == null ? null : Text(sub!, style: const TextStyle(fontSize: 12.5, color: Brand.inkSoft)),
    trailing: const Icon(LucideIcons.chevronRight, size: 18, color: Brand.inkFaint),
    onTap: onTap,
  );
}

/// App language switch, like the website's EN / नेपाली toggle.
class LanguageCard extends StatelessWidget {
  const LanguageCard({super.key});

  @override
  Widget build(BuildContext context) {
    final np = AppLang.instance.np;
    return RowGroup(
      label: tr('Language', 'भाषा'),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
          child: Row(
            children: [
              const Icon(LucideIcons.languages, size: 20, color: Brand.inkSoft),
              const SizedBox(width: 12),
              Expanded(
                child: Text(tr('App language', 'एपको भाषा'), style: const TextStyle(fontSize: 15, color: Brand.ink)),
              ),
              for (final (v, label) in const [(false, 'English'), (true, 'नेपाली')])
                Padding(
                  padding: const EdgeInsets.only(left: 6),
                  child: InkPill(
                    label: label,
                    height: 38,
                    fontSize: 13.5,
                    color: np == v ? Brand.ink : Brand.sky50,
                    fg: np == v ? Colors.white : Brand.ink,
                    onTap: () => AppLang.instance.setNepali(v),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

enum _Kind { text, options, date, multi, long }

/// An editable profile field: its API key, label, and how it is edited.
class _Field {
  const _Field(
    this.key,
    this.labelEn,
    this.labelNp,
    this.read, {
    this.whyEn,
    this.whyNp,
    this.nudgeEn,
    this.nudgeNp,
    this.options,
    this.keyboard,
    this.required = false,
    this.kind = _Kind.text,
  });
  final String key;
  final String labelEn, labelNp;
  final String? Function(UserProfile) read;
  final String? whyEn, whyNp, nudgeEn, nudgeNp;
  final List<String>? options;
  final TextInputType? keyboard;
  final bool required;
  final _Kind kind;

  String get label => tr(labelEn, labelNp);
  String? get why => whyEn == null ? null : tr(whyEn!, whyNp ?? whyEn!);
  String? get nudge => nudgeEn == null ? null : tr(nudgeEn!, nudgeNp ?? nudgeEn!);

  String? display(UserProfile p) {
    final v = read(p);
    if (key == 'qualificationLevel') return _SignedInProfileState._shortQual(v);
    if (key == 'preferredExam' && v != null) return v.replaceFirst(RegExp(r'^Lok Sewa \(PSC\) - '), '');
    if (key == 'dateOfBirth' && v != null && p.effectiveAge != null) {
      return '$v · ${tr('${p.effectiveAge} years', '${trNum(p.effectiveAge!)} वर्ष')}';
    }
    if (key == 'preferredCategories') {
      final labels = {for (final (id, l, _) in vacancyTypes) id: l};
      return p.preferredCategories.isEmpty ? null : p.preferredCategories.map((c) => labels[c] ?? c).join(', ');
    }
    if (kind == _Kind.long && v != null && v.length > 80) return '${v.substring(0, 80)}…';
    return v;
  }

  static final none = _Field('', '', '', (_) => null);
  static final name = _Field(
    'name',
    'Full name',
    'पूरा नाम',
    (p) => p.name,
    whyEn: 'As it appears on your certificates.',
    whyNp: 'प्रमाणपत्रमा भए जस्तै।',
    required: true,
  );
  static final phone = _Field(
    'phone',
    'Phone number',
    'फोन नम्बर',
    (p) => p.phone,
    whyEn: 'Only you and our team can see it.',
    whyNp: 'तपाईं र हाम्रो टोलीले मात्र देख्छ।',
    nudgeEn: 'Add your phone number so we can reach you about deadlines.',
    nudgeNp: 'अन्तिम मितिबारे खबर गर्न फोन नम्बर थप्नुहोस्।',
    keyboard: TextInputType.phone,
  );
  static final dob = _Field(
    'dateOfBirth',
    'Date of birth',
    'जन्म मिति',
    (p) => p.dateOfBirth,
    whyEn: 'Used to check age limits.',
    nudgeEn: 'Add your date of birth so I can check age limits for you.',
    nudgeNp: 'उमेर हद जाँच्न जन्म मिति थप्नुहोस्।',
    kind: _Kind.date,
  );
  static final about = _Field(
    'resumeText',
    'About me',
    'मेरोबारे',
    (p) => p.resumeText,
    whyEn: 'A few lines about your experience and skills.',
    whyNp: 'तपाईंको अनुभव र सीपबारे केही लाइन।',
    kind: _Kind.long,
  );
  static final province = _Field(
    'province',
    'Province',
    'प्रदेश',
    (p) => p.province,
    whyEn: 'Pradesh Lok Sewa vacancies favour permanent residents.',
    whyNp: 'प्रदेश लोक सेवाका विज्ञापनमा स्थायी बासिन्दालाई प्राथमिकता हुन्छ।',
    options: provinces,
    kind: _Kind.options,
  );
  static final district = _Field(
    'district',
    'District',
    'जिल्ला',
    (p) => p.district,
    whyEn: 'We use this to show vacancies posted near you.',
    whyNp: 'नजिकका विज्ञापन देखाउन प्रयोग हुन्छ।',
    nudgeEn: 'Add your district so I can show vacancies posted near you.',
    nudgeNp: 'नजिकका विज्ञापन देखाउन जिल्ला थप्नुहोस्।',
  );
  static final municipality = _Field(
    'municipality',
    'Municipality',
    'नगरपालिका / गाउँपालिका',
    (p) => p.municipality,
    whyEn: 'For local level (Nagarpalika) jobs.',
  );
  static final ward = _Field('ward', 'Ward no.', 'वडा नं.', (p) => p.ward, keyboard: TextInputType.number);
  static final qualification = _Field(
    'qualificationLevel',
    'Qualification',
    'योग्यता',
    (p) => p.qualificationLevel,
    whyEn: 'Decides which vacancies you are eligible for.',
    whyNp: 'कुन विज्ञापनमा योग्य हुनुहुन्छ भन्ने यसले तय गर्छ।',
    options: qualifications,
    kind: _Kind.options,
  );
  static final field = _Field(
    'fieldOfStudy',
    'Field of study',
    'अध्ययनको विषय',
    (p) => p.fieldOfStudy,
    whyEn: 'For example Statistics, Management, Civil Engineering.',
    whyNp: 'जस्तै तथ्याङ्क, व्यवस्थापन, सिभिल इन्जिनियरिङ।',
    nudgeEn: 'Add your field of study to see jobs that match your degree.',
    nudgeNp: 'आफ्नो डिग्री मिल्ने जागिर हेर्न विषय थप्नुहोस्।',
  );
  static final institution = _Field('institution', 'College / university', 'कलेज / विश्वविद्यालय', (p) => p.institution);
  static final gradYear = _Field(
    'graduationYear',
    'Year finished',
    'उत्तीर्ण वर्ष',
    (p) => p.graduationYear,
    whyEn: 'For example 2079 BS or 2022 AD.',
    whyNp: 'जस्तै २०७९ वि.सं.',
    keyboard: TextInputType.number,
  );
  static final exam = _Field(
    'preferredExam',
    'Target exam',
    'लक्षित परीक्षा',
    (p) => p.preferredExam,
    whyEn: 'For example Nayab Subba or Section Officer.',
    whyNp: 'जस्तै नायब सुब्बा वा शाखा अधिकृत।',
    nudgeEn: 'Tell me which exam you are preparing for.',
    nudgeNp: 'कुन परीक्षाको तयारी गर्दै हुनुहुन्छ भन्नुहोस्।',
  );
  static final categories = _Field(
    'preferredCategories',
    'Show me jobs in',
    'यी क्षेत्रका जागिर देखाउनुहोस्',
    (p) => p.preferredCategories.isEmpty ? null : p.preferredCategories.join(','),
    kind: _Kind.multi,
  );
  static final org = _Field(
    'preferredOrganization',
    'Organisation I want',
    'मनपर्ने संस्था',
    (p) => p.preferredOrganization,
    whyEn: 'For example Nepal Rastra Bank, NEA.',
    whyNp: 'जस्तै नेपाल राष्ट्र बैंक, विद्युत प्राधिकरण।',
  );
  static final workProvince = _Field(
    'preferredProvince',
    'Province I want to work in',
    'काम गर्न चाहेको प्रदेश',
    (p) => p.preferredProvince,
    options: provinces,
    kind: _Kind.options,
  );
  static final workDistrict = _Field(
    'preferredDistrict',
    'District I want to work in',
    'काम गर्न चाहेको जिल्ला',
    (p) => p.preferredDistrict,
  );

  static final all = [district, field, dob, phone, exam, name, province, qualification];
  static List<_Group> get groups => <_Group>[
    _Group(tr('About me', 'मेरोबारे'), [name, phone, dob, about], const Color(0xFFFFEEF3), icon: LucideIcons.user),
    _Group(tr('Where I live', 'म बस्ने ठाउँ'), [province, district, municipality, ward], const Color(0xFFE4F3E6), icon: LucideIcons.house),
    _Group(
      tr('My study', 'मेरो अध्ययन'),
      [qualification, field, institution, gradYear],
      const Color(0xFFE8F1FA),
      icon: LucideIcons.graduationCap,
    ),
    _Group(tr('My exam goal', 'मेरो लक्ष्य'), [exam, categories], const Color(0xFFFCEBE0), icon: LucideIcons.target),
    _Group(
      tr('Where I want to work', 'काम गर्न चाहेको ठाउँ'),
      [org, workProvince, workDistrict],
      const Color(0xFFF1ECFB),
      icon: LucideIcons.mapPin,
    ),
  ];
}

class _Group {
  const _Group(this.title, this.fields, this.tint, {this.icon});
  final String title;
  final List<_Field> fields;
  final Color tint;
  final IconData? icon;
}

/// Multi-select of vacancy types for "Show me jobs in".
class _CategorySheet extends StatefulWidget {
  const _CategorySheet({required this.initial});
  final List<String> initial;

  @override
  State<_CategorySheet> createState() => _CategorySheetState();
}

class _CategorySheetState extends State<_CategorySheet> {
  late final _picked = {...widget.initial};

  @override
  Widget build(BuildContext context) => SafeArea(
    child: Padding(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            tr('Show me jobs in', 'यी क्षेत्रका जागिर देखाउनुहोस्'),
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700, letterSpacing: -0.3, color: Brand.ink),
          ),
          const SizedBox(height: 4),
          Text(
            tr('Pick as many as you like. We use these for "For you".', 'जति पनि छान्न सक्नुहुन्छ। "तपाईंका लागि" मा प्रयोग हुन्छ।'),
            style: const TextStyle(fontSize: 13, color: Brand.inkSoft),
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final (id, label, icon) in vacancyTypes)
                BubbleChip(
                  label,
                  icon: _picked.contains(id) ? LucideIcons.check : icon,
                  selected: _picked.contains(id),
                  onTap: () => setState(() => _picked.contains(id) ? _picked.remove(id) : _picked.add(id)),
                ),
            ],
          ),
          const SizedBox(height: 20),
          FilledButton(onPressed: () => Navigator.pop(context, _picked.toList()), child: Text(tr('Save', 'सुरक्षित गर्नुहोस्'))),
        ],
      ),
    ),
  );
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
      setState(
        () => _error = f.options != null
            ? tr('Choose one.', 'एउटा छान्नुहोस्।')
            : tr('Enter your ${f.label.toLowerCase()}.', '${f.label} लेख्नुहोस्।'),
      );
      return;
    }
    Navigator.pop(context, v ?? '');
  }

  @override
  Widget build(BuildContext context) {
    final f = widget.field;
    final long = f.kind == _Kind.long;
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
          if (f.why != null) ...[const SizedBox(height: 4), Text(f.why!, style: const TextStyle(fontSize: 13, color: Brand.inkSoft))],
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
              keyboardType: long ? TextInputType.multiline : f.keyboard,
              minLines: long ? 4 : 1,
              maxLines: long ? 8 : 1,
              maxLength: long ? 3000 : null,
              textCapitalization: long
                  ? TextCapitalization.sentences
                  : f.keyboard == null
                  ? TextCapitalization.words
                  : TextCapitalization.none,
              onSubmitted: long ? null : (_) => _save(),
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
                  child: Text(tr('Cancel', 'रद्द')),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: FilledButton(onPressed: _save, child: Text(tr('Save', 'सुरक्षित गर्नुहोस्'))),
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
      label: tr('About', 'बारेमा'),
      children: [
        _link(context, LucideIcons.globe, tr('Open the website', 'वेबसाइट खोल्नुहोस्'), AppConfig.siteUrl),
        _link(context, LucideIcons.info, tr('About SarkariSajha', 'सरकारी साझाबारे'), AppConfig.aboutUrl),
        _link(context, LucideIcons.shield, tr('Privacy policy', 'गोपनीयता नीति'), AppConfig.privacyUrl),
        _link(context, LucideIcons.gavel, tr('Terms of use', 'प्रयोगका सर्तहरू'), AppConfig.termsUrl),
        _link(context, LucideIcons.triangleAlert, tr('Disclaimer', 'अस्वीकरण'), '${AppConfig.siteUrl}/disclaimer'),
        _link(context, LucideIcons.mail, tr('Contact', 'सम्पर्क'), AppConfig.contactUrl),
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
