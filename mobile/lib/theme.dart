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
      elevation: 0,
      margin: EdgeInsets.zero,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: Brand.border),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: Brand.ink,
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
      selectedColor: Brand.ink,
      labelStyle: const TextStyle(color: Brand.ink, fontWeight: FontWeight.w500),
      secondaryLabelStyle: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
      side: const BorderSide(color: Brand.border),
      shape: shape,
      showCheckmark: false,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Brand.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Brand.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Brand.sky500, width: 1.5),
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
