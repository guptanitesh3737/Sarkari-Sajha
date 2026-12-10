import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../models/quiz.dart';
import '../screens/auth_screen.dart';
import '../services/auth.dart';
import '../theme.dart';
import 'exam_art.dart';
import 'floating_art.dart';
import 'sky.dart';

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
          backgroundColor: Brand.canvas,
          body: SkyBackground(
            child: SafeArea(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  BackPill(label: tr('Back', 'पछाडि')),
                  const SizedBox(height: 22),
                  DecoratedBox(
                    decoration: softCard(),
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(22, 26, 22, 26),
                      // Signing in rebuilds this widget into [child].
                      child: SignInGateCard(artAsset: artAsset, title: title),
                    ),
                  ),
                ]),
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
  const SignInGateCard({super.key, this.artAsset, this.onSignedIn, this.title});

  final String? artAsset;

  /// What is behind the gate, e.g. "the full Kharidar syllabus".
  final String? title;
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
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        artAsset != null ? ExamArt(asset: artAsset!, size: 132) : const CharacterArt(pose: 'wave', size: 132),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(color: Brand.sky100, borderRadius: BorderRadius.circular(Radii.pill)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Icon(LucideIcons.lock, size: 14, color: Brand.ink),
            SizedBox(width: 6),
            Flexible(
              child: Text(tr('Members only · free', 'सदस्यका लागि · निःशुल्क'), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Brand.ink)),
            ),
          ]),
        ),
        const SizedBox(height: 14),
        Text(
          title == null ? tr('Sign in to continue', 'जारी राख्न साइन इन गर्नुहोस्') : tr('Sign in to see $title', '$title हेर्न साइन इन गर्नुहोस्'),
          textAlign: TextAlign.center,
          style: Fonts.display(24, weight: FontWeight.w600, height: 1.2),
        ),
        if (!AppLang.instance.np) const SizedBox(height: 4),
        if (!AppLang.instance.np) const Text(
          'जारी राख्न लगइन गर्नुहोस्',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w500, color: Brand.inkSoft),
        ),
        const SizedBox(height: 12),
        Text(
          tr('Create a free account or sign in to open the full syllabus, attempt mock tests and past questions, and track your progress.',
              'पूरा पाठ्यक्रम, नमुना परीक्षा, विगतका प्रश्न र आफ्नो प्रगति हेर्न निःशुल्क खाता बनाउनुहोस् वा साइन इन गर्नुहोस्।'),
          textAlign: TextAlign.center,
          style: TextStyle(color: Brand.inkSoft, height: 1.55, fontSize: 15),
        ),
        const SizedBox(height: 22),
        Wrap(alignment: WrapAlignment.center, spacing: 10, runSpacing: 10, children: [
          InkPill(label: tr('Sign up free', 'निःशुल्क खाता खोल्नुहोस्'), onTap: () => _open(context, signUp: true)),
          OutlinedButton(
            style: OutlinedButton.styleFrom(minimumSize: const Size(96, 48), padding: const EdgeInsets.symmetric(horizontal: 24)),
            onPressed: () => _open(context, signUp: false),
            child: Text(tr('Sign in', 'साइन इन')),
          ),
        ]),
      ],
    );
  }
}
