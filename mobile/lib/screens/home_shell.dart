import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import '../widgets/sky.dart';
import 'profile_screen.dart';
import 'quiz_screen.dart';
import 'syllabus_screen.dart';
import 'vacancies_screen.dart';

/// Bottom-navigation shell. Tabs keep their state while switching.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  /// Lets nested screens switch tabs.
  static void goTo(BuildContext context, int index) =>
      context.findAncestorStateOfType<_HomeShellState>()?._select(index);

  static const int vacancies = 0, syllabus = 1, quiz = 2, profile = 3;

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;
  final _visited = <int>{0};

  void _select(int i) => setState(() {
        _index = i;
        _visited.add(i);
      });

  static const _pages = <Widget>[
    VacanciesScreen(),
    SyllabusScreen(),
    QuizScreen(),
    ProfileScreen(),
  ];

  static const _tabs = [
    (LucideIcons.briefcase, 'Vacancies'),
    (LucideIcons.graduationCap, 'Syllabus'),
    (LucideIcons.award, 'Quiz'),
    (LucideIcons.user, 'Profile'),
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
        child: Padding(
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
      ),
    );
  }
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
