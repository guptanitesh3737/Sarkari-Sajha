final Set<String> _marked = {};
final Stopwatch _clock = Stopwatch()..start();

/// Logs a one-off startup milestone (`SSPERF <label> <ms since main()>`) to logcat,
/// release builds included, so cold-start timings can be read with `adb logcat`.
void markStartup(String label) {
  if (!_marked.add(label)) return;
  // ignore: avoid_print
  print('SSPERF $label ${_clock.elapsedMilliseconds}ms');
}
