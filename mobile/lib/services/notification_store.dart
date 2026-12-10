import 'package:flutter/foundation.dart';

import '../models/notification.dart';
import 'api.dart';
import 'auth.dart';

/// In-app notifications for the bell badge and the notifications screen.
class NotificationStore extends ChangeNotifier {
  NotificationStore._() {
    AuthService.instance.addListener(_onAuth);
  }
  static final NotificationStore instance = NotificationStore._();

  List<InAppNotification> items = const [];
  bool loading = false;
  bool loaded = false;
  Object? error;
  String? _for;

  int get unread => items.where((n) => !n.isRead).length;

  void _onAuth() {
    final uid = AuthService.instance.user?.uid;
    if (uid == _for) return;
    items = const [];
    loaded = false;
    error = null;
    _for = null;
    notifyListeners();
    if (uid != null) refresh();
  }

  Future<void> ensureLoaded() async {
    if (!loaded && !loading) await refresh();
  }

  Future<void> refresh() async {
    final uid = AuthService.instance.user?.uid;
    if (uid == null) return;
    loading = true;
    notifyListeners();
    try {
      items = await Api.instance.notifications();
      error = null;
      loaded = true;
      _for = uid;
    } catch (e) {
      error = e;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> markRead(InAppNotification n) async {
    if (n.isRead) return;
    n.isRead = true;
    notifyListeners();
    try {
      await Api.instance.markNotificationRead(n.id);
    } catch (_) {
      // Local state already shows it as read; the next refresh corrects it.
    }
  }

  Future<void> markAllRead() async {
    for (final n in items) {
      n.isRead = true;
    }
    notifyListeners();
    await Api.instance.markAllNotificationsRead();
  }

  Future<void> remove(InAppNotification n) async {
    items = [...items]..remove(n);
    notifyListeners();
    await Api.instance.deleteNotification(n.id);
  }
}
