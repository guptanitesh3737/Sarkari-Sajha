import 'package:material_ui/material_ui.dart';

import '../models/user.dart';
import '../models/vacancy.dart';
import '../services/api.dart';
import '../services/auth.dart';
import '../services/tracker.dart';
import '../theme.dart';
import '../utils/dates.dart';
import '../widgets/common.dart';
import '../widgets/vacancy_card.dart';
import 'home_shell.dart';
import 'vacancy_detail_screen.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: AuthService.instance,
      builder: (context, _) {
        final user = AuthService.instance.user;
        return Scaffold(
          appBar: AppBar(title: const Text('Dashboard')),
          body: user == null
              ? MessageView(
                  icon: Icons.bookmarks_outlined,
                  illustration: 'laptop',
                  title: 'Your exam tracker',
                  message: 'Sign in to save vacancies, track deadlines and keep your quiz history in one place.',
                  actionLabel: 'Sign in or create account',
                  onAction: () => HomeShell.goTo(context, HomeShell.profile),
                )
              : _SignedInDashboard(key: ValueKey(user.uid)),
        );
      },
    );
  }
}

class _SignedInDashboard extends StatefulWidget {
  const _SignedInDashboard({super.key});

  @override
  State<_SignedInDashboard> createState() => _SignedInDashboardState();
}

class _SignedInDashboardState extends State<_SignedInDashboard> {
  Map<String, Vacancy> _byId = const {};
  int? _unread;
  Object? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait<Object?>([
        Tracker.instance.refresh(),
        Api.instance.allVacancies(),
        Api.instance.unreadNotifications().then<int?>((n) => n).catchError((_) => null),
      ]);
      final all = results[1] as List<Vacancy>;
      if (!mounted) return;
      setState(() {
        _byId = {for (final v in all) v.id: v};
        _unread = results[2] as int?;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading && !Tracker.instance.loaded) return const SkeletonList(count: 3);
    if (_error != null && !Tracker.instance.loaded) return ErrorView(error: _error!, onRetry: _load);

    return ListenableBuilder(
      listenable: Tracker.instance,
      builder: (context, _) {
        final items = Tracker.instance.items;
        final resolved = <(TrackedApplication, Vacancy?)>[for (final a in items) (a, _byId[a.vacancyId])];
        final statuses = resolved.map((e) => e.$2?.statusOn()).whereType<DeadlineStatus>().toList();
        final open = statuses.where((s) => s == DeadlineStatus.open || s == DeadlineStatus.closingSoon).length;
        final soon = statuses.where((s) => s == DeadlineStatus.closingSoon).length;
        final name = AuthService.instance.user?.displayName;

        return RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
            children: [
              _Hero(name: name),
              const SizedBox(height: 14),
              Row(children: [
                _StatTile(label: 'Saved', value: '${items.length}', icon: Icons.bookmark_outline_rounded, tint: Brand.tileLav),
                const SizedBox(width: 10),
                _StatTile(label: 'Still open', value: '$open', icon: Icons.lock_open_rounded, tint: Brand.tileBlue),
                const SizedBox(width: 10),
                _StatTile(
                  label: 'Closing soon',
                  value: '$soon',
                  icon: Icons.hourglass_bottom_rounded,
                  tint: Brand.tilePeach,
                  highlight: soon > 0,
                ),
              ]),
              if (_unread != null && _unread! > 0) ...[
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: Brand.sky100, borderRadius: BorderRadius.circular(18)),
                  child: Row(children: [
                    const Icon(Icons.notifications_active_outlined, color: Brand.ink, size: 20),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'You have $_unread unread ${_unread == 1 ? 'notification' : 'notifications'} on the website.',
                        style: const TextStyle(color: Brand.ink),
                      ),
                    ),
                  ]),
                ),
              ],
              const SizedBox(height: 20),
              const Text('Saved vacancies',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Brand.ink)),
              const SizedBox(height: 10),
              if (items.isEmpty)
                MessageView(
                  icon: Icons.bookmark_border_rounded,
                  illustration: 'book',
                  title: 'Nothing saved yet',
                  message: 'Tap the bookmark on any vacancy to track it here.',
                  actionLabel: 'Browse vacancies',
                  onAction: () => HomeShell.goTo(context, HomeShell.vacancies),
                ),
              for (final (app, v) in resolved) ...[
                if (v != null)
                  VacancyCard(
                    vacancy: v,
                    trailing: Pill(app.status, fg: Brand.inkSoft, bg: Brand.greyBg),
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute(builder: (_) => VacancyDetailScreen(idOrSlug: v.slug, initial: v)),
                    ),
                  )
                else
                  _MissingCard(app: app),
                const SizedBox(height: 12),
              ],
            ],
          ),
        );
      },
    );
  }
}

/// Greeting card with the reading character, like the web dashboard hero.
class _Hero extends StatelessWidget {
  const _Hero({this.name});
  final String? name;

  @override
  Widget build(BuildContext context) {
    final first = name?.split(' ').first;
    return Container(
      height: 150,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Radii.card + 4),
        boxShadow: Brand.softShadow,
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Colors.white, Color(0xFFFDF3EE), Color(0xFFE3ECFA)],
        ),
      ),
      child: Stack(children: [
        Positioned(right: -8, bottom: -10, child: Image.asset('assets/illustrations/reader.png', width: 150, height: 150)),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 20, 150, 20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [
            Text(first == null ? 'Hello! 👋' : 'Namaste, $first! 👋',
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Brand.ink)),
            const SizedBox(height: 6),
            const Text('What would you like to study today?',
                style: TextStyle(fontSize: 21, height: 1.2, fontWeight: FontWeight.w700, color: Brand.ink, letterSpacing: -0.3)),
          ]),
        ),
      ]),
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({
    required this.label,
    required this.value,
    required this.icon,
    this.tint = Brand.tileLav,
    this.highlight = false,
  });
  final Color tint;
  final String label;
  final String value;
  final IconData icon;
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: tint,
          borderRadius: BorderRadius.circular(22),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(11)),
            child: Icon(icon, size: 18, color: highlight ? Brand.orange : Brand.brand),
          ),
          const SizedBox(height: 10),
          Text(value, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: Brand.ink)),
          Text(label, style: const TextStyle(fontSize: 12, color: Brand.inkSoft)),
        ]),
      ),
    );
  }
}

class _MissingCard extends StatelessWidget {
  const _MissingCard({required this.app});
  final TrackedApplication app;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ListTile(
        leading: const Icon(Icons.help_outline_rounded, color: Brand.inkSoft),
        title: const Text('Vacancy no longer listed'),
        subtitle: Text('Saved ${formatRaw(app.appliedAt)}'),
        trailing: IconButton(
          tooltip: 'Remove',
          icon: const Icon(Icons.delete_outline_rounded),
          onPressed: () async {
            try {
              await Tracker.instance.toggle(app.vacancyId);
            } catch (e) {
              if (context.mounted) showSnack(context, e.toString());
            }
          },
        ),
      ),
    );
  }
}
