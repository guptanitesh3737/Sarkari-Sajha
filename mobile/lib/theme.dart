import 'package:google_fonts/google_fonts.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// Colours from the website's "sky" theme (src/index.css).
class Brand {
  Brand._();
  static const ink = Color(0xFF0B1220);
  static const inkSoft = Color(0xFF475467);
  static const sky50 = Color(0xFFF3F9FE);
  static const sky100 = Color(0xFFE4F2FC);
  static const sky200 = Color(0xFFCFE8FA);
  static const sky300 = Color(0xFFA9D4F4);
  static const sky400 = Color(0xFF5EA9E2);
  static const sky500 = Color(0xFF3B8FD6);
  static const canvas = Color(0xFFF7FBFF);
  static const border = Color(0xFFE6EDF5);

  static const green = Color(0xFF12B76A);
  static const greenBg = Color(0xFFECFDF3);
  static const amber = Color(0xFFB54708);
  static const amberBg = Color(0xFFFFFAEB);
  static const red = Color(0xFFB42318);
  static const redBg = Color(0xFFFEF3F2);
  static const grey = Color(0xFF667085);
  static const greyBg = Color(0xFFF2F4F7);

  // Primary action colour (buttons, active tab) and pastel tile tints.
  // `brand`/`peach100`/`tile*` names are kept for newer code; they map to the sky palette.
  static const brand = ink;
  static const brandDark = Color(0xFF000000);
  static const peach100 = sky100;
  static const tileLav = Color(0xFFFFE9F0);
  static const tileBlue = Color(0xFFE3EEF9);
  static const tilePeach = Color(0xFFFBE5D8);
  static const tileMint = Color(0xFFDFF1E1);
  // Website chip / tone colours (src/components/vacancies/parts.tsx, styles/*.css).
  static const slate700 = Color(0xFF344054);
  static const slate400 = Color(0xFF98A2B3);
  static const slate300 = Color(0xFFCBD5E1);
  static const slate200 = Color(0xFFE2E8F0);
  static const slate100 = Color(0xFFF1F5F9);
  static const slate50 = Color(0xFFF8FAFC);
  static const line = Color(0xFFE4E9F0);
  static const paper = Color(0xFFFFFDF8);
  static const cream = Color(0xFFFBF7EF);
  static const linkBlue = Color(0xFF0369A1);
  static const coral = Color(0xFFE06B5F);
  static const blue = Color(0xFF3E7CC4);
  static const orange = Color(0xFFE8833A);

  // Bubble UI (AI chat + profile), from the design system.
  static const accentInk = Color(0xFF1F6FB2);
  static const inkFaint = Color(0xFF667085);
  static const bubbleUser = ink;
  static const bubbleAi = Colors.white;

  /// Soft lift used instead of hard borders on cards and bubbles.
  static const softShadow = [
    BoxShadow(color: Color(0x0F0B1220), blurRadius: 2, offset: Offset(0, 1)),
    BoxShadow(color: Color(0x140B1220), blurRadius: 32, spreadRadius: -12, offset: Offset(0, 12)),
  ];
}

/// Website fonts. Headings and big numbers use Bricolage Grotesque (the site's
/// `--font-display`), short friendly lines use Kalam (`.rc-hand`, bundled in
/// assets/google_fonts so it works offline). Body text stays on the platform sans,
/// which is metrically close to Inter and has every weight on-device.
class Fonts {
  Fonts._();

  /// Display face for titles, card headings and big numbers.
  static TextStyle display(double size,
          {FontWeight weight = FontWeight.w700, Color color = Brand.ink, double height = 1.15, double? spacing}) =>
      GoogleFonts.bricolageGrotesque(
        fontSize: size,
        fontWeight: weight,
        color: color,
        height: height,
        letterSpacing: spacing ?? -0.02 * size,
      );

  /// Handwriting (Kalam). Always the bundled bold cut so it never needs the network.
  static TextStyle hand(double size, {Color color = Brand.ink, double height = 1.3}) =>
      GoogleFonts.kalam(fontSize: size, fontWeight: FontWeight.w700, color: color, height: height);
}

/// Corner sizes. Everything is rounded; nothing is a sharp box.
class Radii {
  Radii._();
  static const double tail = 6;
  static const double md = 16;
  static const double card = 24;
  static const double bubble = 20;
  static const double sheet = 28;
  static const double pill = 999;
}

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(
    seedColor: Brand.sky500,
    brightness: Brightness.light,
  ).copyWith(
    primary: Brand.ink,
    onPrimary: Colors.white,
    secondary: Brand.sky500,
    surface: Colors.white,
    onSurface: Brand.ink,
    surfaceContainerHighest: Brand.sky50,
    outline: Brand.border,
    outlineVariant: Brand.border,
  );

  final shape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(999));

  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: Brand.canvas,
    // Lucide arrows/close everywhere, like the website.
    actionIconTheme: ActionIconThemeData(
      backButtonIconBuilder: (_) => const Icon(LucideIcons.arrowLeft),
      closeButtonIconBuilder: (_) => const Icon(LucideIcons.x),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: Colors.transparent,
      foregroundColor: Brand.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      centerTitle: false,
      titleTextStyle: Fonts.display(20, weight: FontWeight.w700),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 2,
      shadowColor: const Color(0x330B1220),
      margin: EdgeInsets.zero,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.card),
        side: const BorderSide(color: Color(0x0A0B1220)),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.sheet)),
      titleTextStyle: Fonts.display(20),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      showDragHandle: true,
      dragHandleColor: Brand.border,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(Radii.sheet))),
    ),
    listTileTheme: ListTileThemeData(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.md)),
    ),
    floatingActionButtonTheme: const FloatingActionButtonThemeData(
      backgroundColor: Brand.brand,
      foregroundColor: Colors.white,
      elevation: 3,
      shape: StadiumBorder(),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: Brand.brand,
        foregroundColor: Colors.white,
        minimumSize: const Size(48, 48),
        shape: shape,
        textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: Brand.ink,
        minimumSize: const Size(48, 48),
        backgroundColor: Colors.white,
        side: const BorderSide(color: Color(0xFFD0D5DD), width: 1.5),
        shape: shape,
        textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: Brand.linkBlue,
        minimumSize: const Size(44, 44),
        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
      ),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: Colors.white,
      selectedColor: Brand.brand,
      labelStyle: const TextStyle(color: Brand.ink, fontWeight: FontWeight.w500),
      secondaryLabelStyle: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
      side: const BorderSide(color: Color(0x240B1220), width: 1.5),
      shape: shape,
      showCheckmark: false,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 15),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.bubble + 6),
        borderSide: const BorderSide(color: Brand.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.bubble + 6),
        borderSide: const BorderSide(color: Brand.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.bubble + 6),
        borderSide: const BorderSide(color: Brand.ink, width: 2),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.bubble + 6),
        borderSide: const BorderSide(color: Brand.red),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.bubble + 6),
        borderSide: const BorderSide(color: Brand.red, width: 1.5),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      indicatorColor: Brand.sky100,
      elevation: 0,
      height: 68,
      labelTextStyle: WidgetStateProperty.resolveWith(
        (s) => TextStyle(
          fontSize: 12,
          fontWeight: s.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500,
          color: s.contains(WidgetState.selected) ? Brand.ink : Brand.inkSoft,
        ),
      ),
      iconTheme: WidgetStateProperty.resolveWith(
        (s) => IconThemeData(color: s.contains(WidgetState.selected) ? Brand.ink : Brand.inkSoft),
      ),
    ),
    dividerTheme: const DividerThemeData(color: Brand.border, space: 1, thickness: 1),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: Brand.ink,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: Brand.ink),
    tabBarTheme: TabBarThemeData(
      labelColor: Brand.ink,
      unselectedLabelColor: Brand.inkSoft,
      indicatorColor: Brand.ink,
      labelStyle: Fonts.display(15, weight: FontWeight.w700, spacing: 0),
      unselectedLabelStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500),
    ),
  );
}
