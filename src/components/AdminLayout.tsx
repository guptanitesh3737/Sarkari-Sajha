import { PAYMENTS_ENABLED } from '../config/features';
import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Briefcase,
  Award,
  Users,
  Bell,
  Sparkles,
  History,
  Settings,
  LogOut,
  ArrowLeft,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Crown,
  Lock,
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Activity,
  Megaphone,
  CreditCard,
  Tag,
  BookOpen,
  Database,
  FileCheck,
  Menu
} from 'lucide-react';
import { BrandMark } from './Header';
import { User as FirebaseUser } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Language, Vacancy, QuizSet, NotificationLog } from '../types';
import { AdminRole, ManagedUser, AdminActivityLog } from '../lib/firestoreService';

interface AdminLayoutProps {
  user: FirebaseUser | null;
  role: AdminRole;
  lang: Language;
  onExitAdmin: () => void;
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  metrics?: {
    totalUsers: number;
    totalVacancies: number;
    publishedVacancies: number;
    draftVacancies: number;
    expiredVacancies: number;
    quizAttemptsCount: number;
    recentActivityCount: number;
  } | null;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  user,
  role,
  lang,
  onExitAdmin,
  children,
  activeTab,
  setActiveTab,
  metrics
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const getRoleBadge = (r: AdminRole) => {
    switch (r) {
      case 'super_admin':
        return {
          label: 'Super Admin',
          color: 'bg-purple-100 text-purple-900 border-purple-300',
          icon: Crown
        };
      case 'admin':
        return {
          label: 'Administrator',
          color: 'bg-rose-100 text-rose-900 border-rose-300',
          icon: ShieldCheck
        };
      case 'editor':
        return {
          label: 'Content Editor',
          color: 'bg-blue-100 text-blue-900 border-blue-300',
          icon: Shield
        };
      default:
        return {
          label: 'User',
          color: 'bg-slate-100 text-slate-700 border-slate-300',
          icon: Lock
        };
    }
  };

  const badgeInfo = getRoleBadge(role);
  const BadgeIcon = badgeInfo.icon;

  // Sidebar navigation items with role gating
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, minRole: 'editor' },
    { id: 'vacancies', label: 'Vacancies', icon: Briefcase, minRole: 'editor' },
    { id: 'announcements', label: 'Announcements', icon: Megaphone, minRole: 'editor', badge: 'CMS' },
    { id: 'quizzes', label: 'Quizzes', icon: Award, minRole: 'editor' },
    // Subscriptions and coupons return in Phase 2 (payments).
    ...(PAYMENTS_ENABLED
      ? [
          { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard, minRole: 'admin', badge: 'Freemium' },
          { id: 'coupons', label: 'Coupons', icon: Tag, minRole: 'admin' }
        ]
      : []),
    { id: 'ai_knowledge', label: 'AI knowledge', icon: BookOpen, minRole: 'editor', badge: 'Verified' },
    { id: 'notifications', label: 'Notifications', icon: Bell, minRole: 'editor' },
    { id: 'users', label: 'Users', icon: Users, minRole: 'admin', badge: role === 'editor' ? 'Restricted' : undefined },
    { id: 'team', label: 'Team & roles', icon: ShieldCheck, minRole: 'admin' },
    { id: 'audit_logs', label: 'Audit log', icon: History, minRole: 'admin' },
    { id: 'maintenance', label: 'Maintenance', icon: Database, minRole: 'super_admin', badge: 'Data Clean' },
    { id: 'beta_observability', label: 'Health & errors', icon: Activity, minRole: 'editor' },
    { id: 'settings', label: 'Settings', icon: Settings, minRole: 'admin' }
  ];

  const handleNavClick = (itemId: string, itemMinRole: string) => {
    if (role === 'editor' && (itemMinRole === 'admin' || itemMinRole === 'super_admin')) {
      return;
    }
    setActiveTab(itemId);
    setMobileNavOpen(false);
  };

  // Group the flat list into a few quiet sections.
  const groups: { title: string; ids: string[] }[] = [
    { title: 'Overview', ids: ['dashboard', 'beta_observability'] },
    { title: 'Content', ids: ['vacancies', 'announcements', 'quizzes', 'ai_knowledge', 'notifications'] },
    { title: 'People', ids: ['users', 'team', 'subscriptions', 'coupons'] },
    { title: 'System', ids: ['audit_logs', 'maintenance', 'settings'] }
  ];
  const activeItem = navItems.find((n) => n.id === activeTab);
  const pageTitle = activeItem?.label || 'Dashboard';
  const initial = (user?.displayName?.[0] || user?.email?.[0] || 'A').toUpperCase();

  const sidebar = (
    <div className="flex h-full flex-col">
      <button
        type="button"
        onClick={onExitAdmin}
        className="flex items-center gap-2.5 px-5 h-14 border-b border-slate-200 text-left"
      >
        <span className="w-7 h-7 rounded-full bg-sky-100 flex items-center justify-center shrink-0">
          <BrandMark className="w-3/5 h-3/5" />
        </span>
        <span className="text-sm font-semibold text-slate-900">SarkariSajha</span>
        <span className="ml-auto text-[11px] text-slate-500">Admin</span>
      </button>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((g) => {
          const items = navItems.filter((n) => g.ids.includes(n.id));
          if (items.length === 0) return null;
          return (
            <div key={g.title}>
              <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-400">{g.title}</p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const isRestricted = role === 'editor' && (item.minRole === 'admin' || item.minRole === 'super_admin');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id, item.minRole)}
                      disabled={isRestricted}
                      title={isRestricted ? 'Needs admin access' : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors ${
                        isActive
                          ? 'bg-sky-50 text-slate-900 font-semibold'
                          : isRestricted
                          ? 'text-slate-300 cursor-not-allowed'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-sky-600' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                      {isRestricted && <Lock className="w-3.5 h-3.5 ml-auto text-slate-300" />}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3 space-y-1">
        <button
          type="button"
          onClick={onExitAdmin}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] text-slate-600 hover:bg-slate-50 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4 text-slate-400" />
          Back to site
        </button>
        <button
          type="button"
          onClick={() => auth.signOut()}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] text-slate-600 hover:bg-slate-50 hover:text-rose-600"
        >
          <LogOut className="w-4 h-4 text-slate-400" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="admin-shell min-h-screen flex font-sans antialiased">
      {/* Sidebar: fixed on desktop, drawer on mobile */}
      <aside className="hidden lg:block w-60 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {sidebar}
      </aside>
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-64 bg-white border-r border-slate-200 h-full">{sidebar}</div>
          <button
            type="button"
            aria-label="Close menu"
            className="flex-1 bg-black/30"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center gap-3">
          <button
            type="button"
            className="lg:hidden p-1.5 -ml-1.5 rounded-md text-slate-500 hover:bg-slate-100"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-[15px] font-semibold text-slate-900 truncate" style={{ fontFamily: 'var(--font-sans)', letterSpacing: 0 }}>
            {pageTitle}
          </h1>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-slate-200 text-[11px] text-slate-600">
              <BadgeIcon className="w-3 h-3 text-slate-400" />
              {badgeInfo.label}
            </span>
            <div className="flex items-center gap-2">
              <span
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center"
                title={user?.email || undefined}
              >
                {initial}
              </span>
              <span className="hidden md:block text-[13px] text-slate-700 max-w-[160px] truncate">
                {user?.displayName || user?.email?.split('@')[0] || 'Admin'}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
