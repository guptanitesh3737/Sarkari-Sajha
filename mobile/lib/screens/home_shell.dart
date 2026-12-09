import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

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

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: IndexedStack(
        index: _index,
        children: [
          // Build tabs lazily, on first visit.
          for (var i = 0; i < _pages.length; i++) _visited.contains(i) ? _pages[i] : const SizedBox.shrink(),
        ],
      ),
      bottomNavigationBar: DecoratedBox(
        decoration: const BoxDecoration(border: Border(top: BorderSide(color: Color(0xFFE6EDF5)))),
        child: NavigationBar(
          selectedIndex: _index,
          onDestinationSelected: _select,
          // Same lucide icons as the website's bottom bar (MobileNavigationBar.tsx).
          destinations: const [
            NavigationDestination(icon: Icon(LucideIcons.briefcase), label: 'Vacancies'),
            NavigationDestination(icon: Icon(LucideIcons.graduationCap), label: 'Syllabus'),
            NavigationDestination(icon: Icon(LucideIcons.award), label: 'Quiz'),
            NavigationDestination(icon: Icon(LucideIcons.user), label: 'Profile'),
          ],
        ),
      ),
    );
  }
}
