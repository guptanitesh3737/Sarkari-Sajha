import 'package:material_ui/material_ui.dart';

import '../models/quiz.dart';
import '../screens/auth_screen.dart';
import '../services/auth.dart';
import '../theme.dart';
import 'exam_art.dart';
import 'floating_art.dart';
import 'app_icons.dart';

/// The exam character for a quiz set, when it belongs to an exam.
String? examArtFor(QuizSet s) => s.examProfile == null ? null : 'assets/exams/${s.examProfile}.png';

/// Syllabus and quizzes are for members. Returns true right away when signed in;
/// otherwise shows the sign-in sheet and returns true only if the user signed in
/// (or signed up) from it, so the caller can continue to what was tapped.
Future<bool> ensureSignedIn(BuildContext context, {String? artAsset}) async {
  if (AuthService.instance.isSignedIn) return true;
  final ok = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    // Background, corner radius and drag handle come from the app's bottomSheetTheme.
    builder: (sheet) => Padding(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
      child: SignInGateCard(
        artAsset: artAsset,
        onSignedIn: () => Navigator.of(sheet).pop(true),
      ),
    ),
  );
  return ok == true && AuthService.instance.isSignedIn;
}

/// Shows [child] only to signed-in users; everyone else gets the sign-in card
/// on its own screen. Guards screens that can be reached directly.
class MembersOnly extends StatelessWidget {
  const MembersOnly({super.key, required this.child, this.artAsset, this.title});

  final Widget child;
  final String? artAsset;
  final String? title;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: AuthService.instance,
      builder: (context, _) {
        if (AuthService.instance.isSignedIn) return child;
        return Scaffold(
          appBar: AppBar(title: title == null ? null : Text(title!)),
          body: SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(Radii.card),
                    border: Border.all(color: Brand.border),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(20, 20, 20, 20),
                    // Signing in rebuilds this widget into [child].
                    child: SignInGateCard(artAsset: artAsset),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

/// The "Sign in to continue" content: character, members chip, title, one
/// line, and Sign up / Sign in buttons that open the app's auth screen.
class SignInGateCard extends StatelessWidget {
  const SignInGateCard({super.key, this.artAsset, this.onSignedIn});

  final String? artAsset;
  final VoidCallback? onSignedIn;

  Future<void> _open(BuildContext context, {required bool signUp}) async {
    final ok = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => AuthScreen(startWithSignUp: signUp)),
    );
    if (ok == true && AuthService.instance.isSignedIn) onSignedIn?.call();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(
          child: Container(
            width: 128,
            height: 128,
            decoration: const BoxDecoration(color: Brand.sky100, shape: BoxShape.circle),
            alignment: Alignment.center,
            child: artAsset != null
                ? ExamArt(asset: artAsset!, size: 112)
                : const CharacterArt(pose: 'wave', size: 112),
          ),
        ),
        const SizedBox(height: 14),
        Center(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(color: Brand.greenBg, borderRadius: BorderRadius.circular(Radii.pill)),
            child: const Row(mainAxisSize: MainAxisSize.min, children: [
              AppIcon(Glyph.unlock, size: 14, color: Color(0xFF027A48)),
              SizedBox(width: 6),
              Flexible(
                child: Text(
                  'Members only · free / सदस्यका लागि · निःशुल्क',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF027A48)),
                ),
              ),
            ]),
          ),
        ),
        const SizedBox(height: 12),
        const Text(
          'Sign in to continue',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: Brand.ink, letterSpacing: -0.4),
        ),
        const Text(
          'जारी राख्न लगइन गर्नुहोस्',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Brand.inkSoft),
        ),
        const SizedBox(height: 10),
        const Text(
          'Create a free account or sign in to open the full syllabus, attempt mock tests and past questions, and track your progress.',
          textAlign: TextAlign.center,
          style: TextStyle(color: Brand.inkSoft, height: 1.4, fontSize: 14),
        ),
        const SizedBox(height: 4),
        const Text(
          'पूरा पाठ्यक्रम हेर्न, नमुना परीक्षा र विगतका प्रश्न अभ्यास गर्न तथा आफ्नो प्रगति हेर्न निःशुल्क खाता बनाउनुहोस् वा लगइन गर्नुहोस्।',
          textAlign: TextAlign.center,
          style: TextStyle(color: Brand.inkFaint, height: 1.4, fontSize: 13),
        ),
        const SizedBox(height: 20),
        FilledButton(
          style: FilledButton.styleFrom(backgroundColor: Brand.ink, foregroundColor: Colors.white),
          onPressed: () => _open(context, signUp: true),
          child: const Text('Sign up free'),
        ),
        const SizedBox(height: 10),
        OutlinedButton(
          onPressed: () => _open(context, signUp: false),
          child: const Text('Sign in'),
        ),
      ],
    );
  }
}
