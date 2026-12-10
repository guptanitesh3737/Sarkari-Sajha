import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../services/api.dart';
import '../services/auth.dart';
import '../theme.dart';
import '../widgets/report_card.dart';
import '../widgets/sky.dart';
import '../widgets/common.dart';
import '../widgets/floating_art.dart';

/// Full-screen sign in, pushed when an action needs an account.
/// Pops `true` after a successful sign in / sign up.
class AuthScreen extends StatelessWidget {
  const AuthScreen({super.key, this.reason, this.startWithSignUp = false});
  final String? reason;

  /// Open on the "Create your account" form instead of sign in.
  final bool startWithSignUp;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Brand.canvas,
      body: SkyBackground(
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: EdgeInsets.fromLTRB(16, 10, 16, 0),
                child: BackPill(label: tr('Back', 'पछाडि')),
              ),
              Expanded(
                child: AuthForm(reason: reason, startWithSignUp: startWithSignUp, onSuccess: () => Navigator.of(context).pop(true)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

enum _Mode { signIn, signUp, reset }

/// Sign in / create account / reset password form.
class AuthForm extends StatefulWidget {
  const AuthForm({super.key, this.reason, this.onSuccess, this.startWithSignUp = false});
  final String? reason;
  final bool startWithSignUp;
  final VoidCallback? onSuccess;

  @override
  State<AuthForm> createState() => _AuthFormState();
}

class _AuthFormState extends State<AuthForm> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  late _Mode _mode = widget.startWithSignUp ? _Mode.signUp : _Mode.signIn;
  bool _busy = false;
  bool _obscure = true;
  String? _error;
  String? _info;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  void _switch(_Mode m) => setState(() {
    _mode = m;
    _error = null;
    _info = null;
  });

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
      _info = null;
    });
    final auth = AuthService.instance;
    try {
      switch (_mode) {
        case _Mode.signIn:
          await auth.signIn(_email.text, _password.text);
        case _Mode.signUp:
          await auth.signUp(_name.text, _email.text, _password.text);
          final n = _name.text.trim();
          if (n.isNotEmpty) {
            try {
              await Api.instance.updateProfile({'name': n});
            } catch (_) {
              // Name can be set later from Profile.
            }
          }
        case _Mode.reset:
          await auth.sendPasswordReset(_email.text);
          setState(() {
            _info = tr('If an account exists for ${_email.text.trim()}, a reset link is on its way. Check your inbox.', '${_email.text.trim()} को खाता भए रिसेट लिङ्क पठाइएको छ। इनबक्स हेर्नुहोस्।');
            _mode = _Mode.signIn;
          });
          return;
      }
      if (!mounted) return;
      showSnack(context, _mode == _Mode.signUp ? tr('Welcome to SarkariSajha!', 'सरकारी साझामा स्वागत छ!') : tr('Signed in', 'साइन इन भयो'));
      widget.onSuccess?.call();
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// "Continue with Google", then the same profile merge the website does after Google sign-in.
  Future<void> _google() async {
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
      _info = null;
    });
    try {
      final ok = await AuthService.instance.signInWithGoogle();
      if (!ok) return;
      final name = AuthService.instance.user?.displayName?.trim();
      try {
        final p = await Api.instance.profile();
        if ((p.name ?? '').trim().isEmpty && name != null && name.isNotEmpty) {
          await Api.instance.updateProfile({'name': name});
        }
      } catch (_) {
        // The profile fills in later from the Profile tab.
      }
      if (!mounted) return;
      showSnack(context, tr('Signed in with Google', 'गुगलबाट साइन इन भयो'));
      widget.onSuccess?.call();
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final (title, subtitle, cta) = switch (_mode) {
      _Mode.signIn => (tr('Welcome back', 'फेरि स्वागत छ'), tr('Sign in to save vacancies and track your quiz scores.', 'विज्ञापन सुरक्षित गर्न र क्विज अंक हेर्न साइन इन गर्नुहोस्।'), tr('Sign in', 'साइन इन')),
      _Mode.signUp => (tr('Create your account', 'आफ्नो खाता बनाउनुहोस्'), tr('Free. Save vacancies, track applications and quiz progress.', 'निःशुल्क। विज्ञापन सुरक्षित गर्नुहोस्, आवेदन र क्विज प्रगति हेर्नुहोस्।'), tr('Create account', 'खाता बनाउनुहोस्')),
      _Mode.reset => (tr('Reset password', 'पासवर्ड रिसेट'), tr("Enter your email and we'll send you a reset link.", 'इमेल लेख्नुहोस्, हामी रिसेट लिङ्क पठाउँछौं।'), tr('Send reset link', 'रिसेट लिङ्क पठाउनुहोस्')),
    };

    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
      child: Container(
        padding: const EdgeInsets.fromLTRB(20, 22, 20, 16),
        decoration: softCard(),
        child: Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  const CharacterArt(pose: 'wave', size: 84),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 16),
                      child: RcSay(
                        child: Text(
                          _mode == _Mode.signUp
                              ? tr('Namaste! It is free.', 'नमस्ते! यो निःशुल्क छ।')
                              : (_mode == _Mode.reset ? tr('No worries!', 'चिन्ता नगर्नुहोस्!') : tr('Namaste! Welcome back.', 'नमस्ते! फेरि स्वागत छ।')),
                          style: rcHand(size: 16.5),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Text(title, style: Fonts.display(26, weight: FontWeight.w600)),
              const SizedBox(height: 6),
              Text(widget.reason ?? subtitle, style: const TextStyle(color: Brand.inkSoft, height: 1.5, fontSize: 15)),
              const SizedBox(height: 22),
              if (_info != null) _Banner(text: _info!, ok: true),
              if (_error != null) _Banner(text: _error!, ok: false),
              if (_mode == _Mode.signUp) ...[
                TextFormField(
                  controller: _name,
                  textCapitalization: TextCapitalization.words,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.name],
                  decoration: InputDecoration(labelText: tr('Full name', 'पूरा नाम'), prefixIcon: const Icon(LucideIcons.user)),
                ),
                const SizedBox(height: 12),
              ],
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                textInputAction: _mode == _Mode.reset ? TextInputAction.done : TextInputAction.next,
                autofillHints: const [AutofillHints.email],
                decoration: InputDecoration(labelText: tr('Email', 'इमेल'), prefixIcon: const Icon(LucideIcons.mail)),
                validator: (v) {
                  final s = (v ?? '').trim();
                  if (s.isEmpty) return tr('Enter your email', 'इमेल लेख्नुहोस्');
                  if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(s)) return 'Enter a valid email';
                  return null;
                },
                onFieldSubmitted: _mode == _Mode.reset ? (_) => _submit() : null,
              ),
              if (_mode != _Mode.reset) ...[
                const SizedBox(height: 12),
                TextFormField(
                  controller: _password,
                  obscureText: _obscure,
                  textInputAction: TextInputAction.done,
                  autofillHints: [_mode == _Mode.signUp ? AutofillHints.newPassword : AutofillHints.password],
                  decoration: InputDecoration(
                    labelText: tr('Password', 'पासवर्ड'),
                    prefixIcon: const Icon(LucideIcons.lock),
                    suffixIcon: IconButton(
                      tooltip: _obscure ? tr('Show password', 'पासवर्ड देखाउनुहोस्') : tr('Hide password', 'पासवर्ड लुकाउनुहोस्'),
                      icon: Icon(_obscure ? LucideIcons.eye : LucideIcons.eyeOff),
                      onPressed: () => setState(() => _obscure = !_obscure),
                    ),
                  ),
                  validator: (v) {
                    final s = v ?? '';
                    if (s.isEmpty) return tr('Enter your password', 'पासवर्ड लेख्नुहोस्');
                    if (_mode == _Mode.signUp && s.length < 6) return tr('Use at least 6 characters', 'कम्तीमा ६ अक्षर राख्नुहोस्');
                    return null;
                  },
                  onFieldSubmitted: (_) => _submit(),
                ),
              ],
              if (_mode == _Mode.signIn)
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton(onPressed: () => _switch(_Mode.reset), child: Text(tr('Forgot password?', 'पासवर्ड बिर्सनुभयो?'))),
                )
              else
                const SizedBox(height: 16),
              FilledButton(
                onPressed: _busy ? null : _submit,
                child: _busy
                    ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white))
                    : Text(cta),
              ),
              if (_mode != _Mode.reset) ...[
                const SizedBox(height: 14),
                Row(children: [
                  const Expanded(child: Divider(color: Brand.line)),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Text(tr('or', 'वा'), style: const TextStyle(fontSize: 12.5, color: Brand.slate400)),
                  ),
                  const Expanded(child: Divider(color: Brand.line)),
                ]),
                const SizedBox(height: 14),
                OutlinedButton(
                  onPressed: _busy ? null : _google,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Brand.ink,
                    backgroundColor: Colors.white,
                    minimumSize: const Size.fromHeight(50),
                    side: const BorderSide(color: Brand.slate200, width: 1.5),
                    shape: const StadiumBorder(),
                    textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                  ),
                  child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                    const GoogleLogo(size: 18),
                    const SizedBox(width: 10),
                    Text(tr('Continue with Google', 'गुगलबाट अगाडि बढ्नुहोस्')),
                  ]),
                ),
              ],
              const SizedBox(height: 16),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    _mode == _Mode.signUp ? tr('Already have an account?', 'पहिल्यै खाता छ?') : (_mode == _Mode.reset ? tr('Remembered it?', 'सम्झनुभयो?') : tr('New here?', 'नयाँ हुनुहुन्छ?')),
                    style: const TextStyle(color: Brand.inkSoft),
                  ),
                  TextButton(
                    onPressed: () => _switch(_mode == _Mode.signIn ? _Mode.signUp : _Mode.signIn),
                    child: Text(_mode == _Mode.signIn ? tr('Create account', 'खाता बनाउनुहोस्') : tr('Sign in', 'साइन इन')),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Banner extends StatelessWidget {
  const _Banner({required this.text, required this.ok});
  final String text;
  final bool ok;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: ok ? Brand.greenBg : Brand.redBg, borderRadius: BorderRadius.circular(16)),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(ok ? LucideIcons.circleCheck : LucideIcons.circleAlert, size: 18, color: ok ? const Color(0xFF027A48) : Brand.red),
          const SizedBox(width: 8),
          Expanded(
            child: Text(text, style: TextStyle(color: ok ? const Color(0xFF027A48) : Brand.red, height: 1.4)),
          ),
        ],
      ),
    );
  }
}


/// Google's four-colour "G" (brand mark for the sign-in button), drawn with arcs.
class GoogleLogo extends StatelessWidget {
  const GoogleLogo({super.key, this.size = 18});
  final double size;

  @override
  Widget build(BuildContext context) =>
      SizedBox(width: size, height: size, child: CustomPaint(painter: _GooglePainter()));
}

class _GooglePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width;
    final stroke = s * 0.2;
    final rect = Rect.fromCircle(center: Offset(s / 2, s / 2), radius: (s - stroke) / 2);
    Paint p(Color c) => Paint()
      ..color = c
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;
    const deg = 3.1415926535 / 180;
    canvas.drawArc(rect, -40 * deg, -100 * deg, false, p(const Color(0xFFEA4335))); // red, top
    canvas.drawArc(rect, -140 * deg, -90 * deg, false, p(const Color(0xFFFBBC05))); // yellow, left
    canvas.drawArc(rect, 130 * deg, -95 * deg, false, p(const Color(0xFF34A853))); // green, bottom
    canvas.drawArc(rect, 35 * deg, -35 * deg, false, p(const Color(0xFF4285F4))); // blue, right
    canvas.drawRect(Rect.fromLTWH(s / 2, s / 2 - stroke / 2, s / 2 - stroke / 4, stroke), Paint()..color = const Color(0xFF4285F4));
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
