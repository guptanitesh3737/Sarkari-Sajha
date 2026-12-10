import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../i18n.dart';
import '../services/api.dart';
import '../theme.dart';
import '../widgets/push_ui.dart';
import '../widgets/sky.dart';
import 'profile_screen.dart';
import 'quiz_screen.dart';
import 'syllabus_screen.dart';
import 'vacancies_screen.dart';

/// Bottom-navigation shell. Tabs keep their state while switching.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  /// Lets nested screens switch tabs.
  /// Works from pushed routes too (they are not inside the shell's subtree).
  static void goTo(BuildContext context, int index) =>
      (context.findAncestorStateOfType<_HomeShellState>() ?? _HomeShellState._live)?._select(index);

  static const int vacancies = 0, syllabus = 1, quiz = 2, profile = 3;

  /// The shell's context (under the app's Navigator), for opening screens from push taps.
  static BuildContext? get liveContext {
    final s = _HomeShellState._live;
    return s != null && s.mounted ? s.context : null;
  }

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  // Static so a language switch (which rebuilds the app) keeps the open tab.
  static int _last = 0;
  int _index = _last;
  late final _visited = <int>{_last};

  /// The shell on screen, for routes pushed above it.
  static _HomeShellState? _live;

  @override
  void initState() {
    super.initState();
    _live = this;
    // Push: listen for taps / foreground messages once the first screen is drawn.
    WidgetsBinding.instance.addPostFrameCallback((_) => PushRouter.start());
  }

  @override
  void dispose() {
    if (_live == this) _live = null;
    super.dispose();
  }

  void _select(int i) => setState(() {
        _index = _last = i;
        _visited.add(i);
      });

  static const _pages = <Widget>[
    VacanciesScreen(),
    SyllabusScreen(),
    QuizScreen(),
    ProfileScreen(),
  ];

  static List<(IconData, String)> get _tabs => [
        (LucideIcons.briefcase, tr('Vacancies', 'विज्ञापन')),
        (LucideIcons.graduationCap, tr('Syllabus', 'पाठ्यक्रम')),
        (LucideIcons.award, tr('Quiz', 'क्विज')),
        (LucideIcons.user, tr('Profile', 'प्रोफाइल')),
      ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Brand.canvas,
      extendBody: true,
      body: SkyBackground(
        child: IndexedStack(
          index: _index,
          children: [
            // Build tabs lazily, on first visit.
            for (var i = 0; i < _pages.length; i++) _visited.contains(i) ? _pages[i] : const SizedBox.shrink(),
          ],
        ),
      ),
      // The website's floating bottom bar: white pill, the active tab is an ink pill.
      bottomNavigationBar: SafeArea(
        top: false,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const _OfflineNote(),
          Padding(
          padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
          child: Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.96),
              borderRadius: BorderRadius.circular(40),
              border: Border.all(color: const Color(0x0D000000)),
              boxShadow: floatShadow,
            ),
            child: Row(children: [
              for (var i = 0; i < _tabs.length; i++)
                Expanded(child: _NavItem(icon: _tabs[i].$1, label: _tabs[i].$2, active: i == _index, onTap: () => _select(i))),
            ]),
          ),
        ),
        ]),
      ),
    );
  }
}

/// "Offline · showing saved copy" pill above the tab bar while reads fail for lack of network.
class _OfflineNote extends StatelessWidget {
  const _OfflineNote();

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<bool>(
        valueListenable: Api.instance.offline,
        builder: (context, offline, _) => !offline
            ? const SizedBox.shrink()
            : Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                  decoration: BoxDecoration(color: Brand.ink, borderRadius: BorderRadius.circular(99)),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(LucideIcons.wifiOff, size: 14, color: Colors.white),
                    const SizedBox(width: 7),
                    Text(tr('Offline · showing saved copy', 'अफलाइन · सुरक्षित प्रति देखाउँदै'),
                        style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500, color: Colors.white)),
                  ]),
                ),
              ),
      );
}

class _NavItem extends StatelessWidget {
  const _NavItem({required this.icon, required this.label, required this.active, required this.onTap});
  final IconData icon;
  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: active,
        label: label,
        excludeSemantics: true,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeOut,
            height: 54,
            margin: const EdgeInsets.symmetric(horizontal: 2),
            decoration: BoxDecoration(color: active ? Brand.ink : Colors.transparent, borderRadius: BorderRadius.circular(30)),
            child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
              Icon(icon, size: 20, color: active ? Colors.white : const Color(0xFF64748B)),
              const SizedBox(height: 3),
              Text(label,
                  maxLines: 1,
                  style: TextStyle(
                      fontSize: 11, height: 1, fontWeight: active ? FontWeight.w600 : FontWeight.w500, color: active ? Colors.white : const Color(0xFF64748B))),
            ]),
          ),
        ),
      );
}
