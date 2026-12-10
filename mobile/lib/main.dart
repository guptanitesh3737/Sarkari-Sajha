import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import 'config.dart';
import 'i18n.dart';
import 'screens/home_shell.dart';
import 'services/auth.dart';
import 'services/push.dart';
import 'services/quiz_prefs.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.dark,
    systemNavigationBarColor: Colors.white,
    systemNavigationBarIconBrightness: Brightness.dark,
  ));
  await Future.wait([
    AuthService.instance.restore(),
    AppLang.instance.load(),
    QuizPrefs.instance.load(),
    PushService.instance.init(),
  ]);
  runApp(const SarkariSajhaApp());
}

class SarkariSajhaApp extends StatelessWidget {
  const SarkariSajhaApp({super.key});

  @override
  Widget build(BuildContext context) {
    // A language switch rebuilds everything (const widgets included); the shell
    // remembers which tab was open.
    return ListenableBuilder(
      listenable: AppLang.instance,
      builder: (context, _) => MaterialApp(
        key: ValueKey(AppLang.instance.code),
        title: AppConfig.appName,
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        home: const HomeShell(),
      ),
    );
  }
}
