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
    appBarTheme: const AppBarTheme(
      backgroundColor: Brand.canvas,
      foregroundColor: Brand.ink,
      elevation: 0,
      scrolledUnderElevation: 0.5,
      surfaceTintColor: Colors.transparent,
      centerTitle: false,
      titleTextStyle: TextStyle(
        color: Brand.ink,
        fontSize: 20,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.3,
      ),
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
        textStyle: const TextStyle(fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: Brand.ink,
        minimumSize: const Size(48, 48),
        side: const BorderSide(color: Brand.border),
        shape: shape,
        textStyle: const TextStyle(fontWeight: FontWeight.w600),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(foregroundColor: Brand.sky500),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: Colors.white,
      selectedColor: Brand.brand,
      labelStyle: const TextStyle(color: Brand.ink, fontWeight: FontWeight.w500),
      secondaryLabelStyle: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
      side: const BorderSide(color: Brand.border),
      shape: shape,
      showCheckmark: false,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Brand.canvas,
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
        borderSide: const BorderSide(color: Brand.sky500, width: 1.5),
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
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
  );
}
