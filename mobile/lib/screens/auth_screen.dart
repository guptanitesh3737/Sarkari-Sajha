import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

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
              const Padding(
                padding: EdgeInsets.fromLTRB(16, 10, 16, 0),
                child: BackPill(label: 'Back'),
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
            _info = 'If an account exists for ${_email.text.trim()}, a reset link is on its way. Check your inbox.';
            _mode = _Mode.signIn;
          });
          return;
      }
      if (!mounted) return;
      showSnack(context, _mode == _Mode.signUp ? 'Welcome to SarkariSajha!' : 'Signed in');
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
      _Mode.signIn => ('Welcome back', 'Sign in to save vacancies and track your quiz scores.', 'Sign in'),
      _Mode.signUp => ('Create your account', 'Free. Save vacancies, track applications and quiz progress.', 'Create account'),
      _Mode.reset => ('Reset password', "Enter your email and we'll send you a reset link.", 'Send reset link'),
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
                              ? 'Namaste! It is free.'
                              : (_mode == _Mode.reset ? 'No worries!' : 'Namaste! Welcome back.'),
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
                  decoration: const InputDecoration(labelText: 'Full name', prefixIcon: Icon(LucideIcons.user)),
                ),
                const SizedBox(height: 12),
              ],
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                textInputAction: _mode == _Mode.reset ? TextInputAction.done : TextInputAction.next,
                autofillHints: const [AutofillHints.email],
                decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(LucideIcons.mail)),
                validator: (v) {
                  final s = (v ?? '').trim();
                  if (s.isEmpty) return 'Enter your email';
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
                    labelText: 'Password',
                    prefixIcon: const Icon(LucideIcons.lock),
                    suffixIcon: IconButton(
                      tooltip: _obscure ? 'Show password' : 'Hide password',
                      icon: Icon(_obscure ? LucideIcons.eye : LucideIcons.eyeOff),
                      onPressed: () => setState(() => _obscure = !_obscure),
                    ),
                  ),
                  validator: (v) {
                    final s = v ?? '';
                    if (s.isEmpty) return 'Enter your password';
                    if (_mode == _Mode.signUp && s.length < 6) return 'Use at least 6 characters';
                    return null;
                  },
                  onFieldSubmitted: (_) => _submit(),
                ),
              ],
              if (_mode == _Mode.signIn)
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton(onPressed: () => _switch(_Mode.reset), child: const Text('Forgot password?')),
                )
              else
                const SizedBox(height: 16),
              FilledButton(
                onPressed: _busy ? null : _submit,
                child: _busy
                    ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white))
                    : Text(cta),
              ),
              const SizedBox(height: 16),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    _mode == _Mode.signUp ? 'Already have an account?' : (_mode == _Mode.reset ? 'Remembered it?' : 'New here?'),
                    style: const TextStyle(color: Brand.inkSoft),
                  ),
                  TextButton(
                    onPressed: () => _switch(_mode == _Mode.signIn ? _Mode.signUp : _Mode.signIn),
                    child: Text(_mode == _Mode.signIn ? 'Create account' : 'Sign in'),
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
