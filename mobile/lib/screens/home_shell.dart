import 'package:material_ui/material_ui.dart';

import 'ai_chat_screen.dart';
import 'dashboard_screen.dart';
import 'profile_screen.dart';
import 'quiz_screen.dart';
import 'syllabus_screen.dart';
import 'vacancies_screen.dart';

/// Bottom-navigation shell. Tabs keep their state while switching.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  /// Lets nested screens switch tabs (e.g. "Sign in" on the dashboard).
  static void goTo(BuildContext context, int index) =>
      context.findAncestorStateOfType<_HomeShellState>()?._select(index);

  static const int vacancies = 0, syllabus = 1, quiz = 2, dashboard = 3, profile = 4;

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
    DashboardScreen(),
    ProfileScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      // The AI assistant floats above every tab except Profile, as a chat bubble.
      floatingActionButton: _index == HomeShell.profile
          ? null
          : FloatingActionButton.extended(
              heroTag: 'ask-ai',
              onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const AiChatScreen())),
              icon: const Icon(Icons.auto_awesome_rounded, size: 18),
              label: const Text('Ask AI', style: TextStyle(fontWeight: FontWeight.w600)),
              shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.only(
                  topLeft: Radius.circular(22),
                  topRight: Radius.circular(22),
                  bottomLeft: Radius.circular(22),
                  bottomRight: Radius.circular(6),
                ),
              ),
            ),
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
          destinations: const [
            NavigationDestination(
                icon: Icon(Icons.work_outline_rounded), selectedIcon: Icon(Icons.work_rounded), label: 'Vacancies'),
            NavigationDestination(
                icon: Icon(Icons.menu_book_outlined), selectedIcon: Icon(Icons.menu_book_rounded), label: 'Syllabus'),
            NavigationDestination(
                icon: Icon(Icons.quiz_outlined), selectedIcon: Icon(Icons.quiz_rounded), label: 'Quiz'),
            NavigationDestination(
                icon: Icon(Icons.space_dashboard_outlined),
                selectedIcon: Icon(Icons.space_dashboard_rounded),
                label: 'Dashboard'),
            NavigationDestination(
                icon: Icon(Icons.person_outline_rounded), selectedIcon: Icon(Icons.person_rounded), label: 'Profile'),
          ],
        ),
      ),
    );
  }
}
