/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { getAdminBase, isAdminPath } from './lib/adminPath';
import { Character } from './components/characters/Character';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from './lib/firebase';
import { Header } from './components/Header';
import { VacancyList } from './components/VacancyList';
import { PAYMENTS_ENABLED } from './config/features';
import { isEmailLinkSignIn } from './lib/emailLink';
import { OfflineStatusBar } from './components/OfflineStatusBar';
import { PwaInstallPrompt } from './components/PwaInstallPrompt';
import { MobileNavigationBar } from './components/MobileNavigationBar';
import { VacancyDetailSkeleton, PageSkeleton } from './components/Skeletons';
import { setPageSEO } from './utils/seo';
import { Footer } from './components/Footer';
import { AnnouncementPopupModal } from './components/AnnouncementPopupModal';
import { loadQuizSets } from './lib/quizSets';
import type { AdminRole } from './lib/firestoreService';
import {
  Vacancy,
  UserProfile,
  QuizSet,
  QuizAttempt,
  NotificationLog,
  ApplicationTrack,
  Language,
  ApplicationStatus,
  Theme,
  UserSubscription
} from './types';

// ---- Code-split pages and modals: only the vacancy list (the landing page) ships in the entry chunk.
const named = <K extends string, M extends Record<K, React.ComponentType<any>>>(load: () => Promise<M>, key: K) =>
  lazy(() => load().then((m) => ({ default: m[key] })));
const loadDashboard = () => import('./components/Dashboard');
const loadQuizEngine = () => import('./components/QuizEngine');
const loadSyllabus = () => import('./components/SyllabusBrowser');
const loadDetailPage = () => import('./components/VacancyDetailPage');
const Dashboard = named(loadDashboard, 'Dashboard');
const QuizEngine = named(loadQuizEngine, 'QuizEngine');
const SyllabusBrowser = named(loadSyllabus, 'SyllabusBrowser');
const VacancyDetailPage = named(loadDetailPage, 'VacancyDetailPage');
const VacancyDetailModal = named(() => import('./components/VacancyDetailModal'), 'VacancyDetailModal');
const ProfileModal = named(() => import('./components/ProfileModal'), 'ProfileModal');
const AuthModal = named(() => import('./components/AuthModal'), 'AuthModal');
const SubscriptionModal = named(() => import('./components/SubscriptionModal'), 'SubscriptionModal');
const UserNotificationCenterModal = named(() => import('./components/UserNotificationCenterModal'), 'UserNotificationCenterModal');
const MobileMoreDrawer = named(() => import('./components/MobileMoreDrawer'), 'MobileMoreDrawer');
const BetaFeedbackModal = named(() => import('./components/BetaFeedbackModal'), 'BetaFeedbackModal');
const UnauthorizedAccess = named(() => import('./components/UnauthorizedAccess'), 'UnauthorizedAccess');
const AboutPage = named(() => import('./components/AboutPage'), 'AboutPage');
const PrivacyPage = named(() => import('./components/PrivacyPage'), 'PrivacyPage');
const TermsPage = named(() => import('./components/TermsPage'), 'TermsPage');
const DisclaimerPage = named(() => import('./components/DisclaimerPage'), 'DisclaimerPage');
const ContactPage = named(() => import('./components/ContactPage'), 'ContactPage');
const NotFoundPage = named(() => import('./components/NotFoundPage'), 'NotFoundPage');
const AdminLayout = named(() => import('./components/AdminLayout'), 'AdminLayout');
const AdminMfaGate = named(() => import('./components/AdminMfaGate'), 'AdminMfaGate');
const AdminPortal = named(() => import('./components/AdminPortal'), 'AdminPortal');
/** Firestore SDK + user-data helpers, downloaded only once someone is signed in (or an admin view needs it). */
const firestoreService = () => import('./lib/firestoreService');
const EmailLinkSignInPrompt = named(() => import('./components/EmailLinkSignInPrompt'), 'EmailLinkSignInPrompt');

/** Warm the chunks a visitor most likely opens next, once the first screen is up and the browser is idle. */
function prefetchLikelyRoutes() {
  const run = () => {
    loadSyllabus().catch(() => {});
    loadQuizEngine().catch(() => {});
    loadDetailPage().catch(() => {});
  };
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 4000 });
  else window.setTimeout(run, 2500);
}

const REMOVED_PATHS = /^\/(ai-assistant|assistant|subjective|written|leaderboard|ranks|matcher|alerts|notifications)(\/|$)/;

/** Slug of a vacancy detail URL (/vacancies/<slug> or /vacancy/<slug>), or '' for the list itself. */
function vacancySlugFromPath(path: string): string {
  const m = path.match(/^\/(?:vacancies|vacancy)\/([^/?#]+)/i);
  return m ? m[1] : '';
}

/**
 * Maps a URL path to the top-level tab. Covers every path the sitemap lists
 * ('/', /vacancies, /vacancies/<slug>, /quiz, /syllabus, /syllabus/<slug>, /about, /disclaimer, /privacy, /terms, /contact).
 * The secret admin path (src/lib/adminPath.ts) and removed paths are handled by the callers.
 */
function tabFromPath(rawPath: string): string {
  // Ignore trailing slashes and case: '/Vacancies/' === '/vacancies'.
  const path = rawPath.toLowerCase().replace(/\/+$/, '') || '/';
  const is = (prefix: string) => path === prefix || path.startsWith(prefix + '/');
  if (path === '/' || path === '/index.html' || is('/home')) return 'vacancies';
  if (is('/vacancies') || is('/vacancy') || is('/jobs')) return vacancySlugFromPath(path) ? 'vacancy_detail' : 'vacancies';
  if (is('/dashboard') || is('/user') || is('/tracker') || is('/saved-jobs')) return 'dashboard';
  if (is('/syllabus')) return 'syllabus';
  if (is('/quizzes') || is('/quiz')) return 'quizzes';
  if (is('/about')) return 'about';
  if (is('/privacy') || is('/privacy-policy')) return 'privacy';
  if (is('/terms') || is('/terms-of-service')) return 'terms';
  if (is('/disclaimer')) return 'disclaimer';
  if (is('/contact')) return 'contact';
  return 'not_found';
}

// Signed-out visitors get an empty profile (same id as the old demo profile so guest checks keep working).
const GUEST_PROFILE: UserProfile = {
  id: 'usr_default_01',
  name: '',
  email: '',
  phone: '',
  qualificationLevel: '' as UserProfile['qualificationLevel'],
  fieldOfStudy: '',
  province: '' as UserProfile['province'],
  age: 0,
  preferredCategories: [],
  notificationPrefs: { email: true, sms: true, push: true, frequency: 'instant' },
  resumeText: '',
};
import { recordRecentlyViewed } from './utils/userDashboardUtils';

export default function App() {
  // The site is light-only by design. `theme`/`setTheme` stay so existing props keep compiling.
  const theme: Theme = 'light';
  const setTheme = (_newTheme: Theme) => {};

  // Opened from a passwordless sign-in email: a small dialog finishes it (and asks for the email if needed).
  const [emailLinkPending] = useState(() => isEmailLinkSignIn());

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try {
      localStorage.removeItem('sarkarisajha_theme');
    } catch {
      // Storage can be unavailable (private mode); nothing to clean up then.
    }
  }, []);

  const [activeTab, setActiveTabState] = useState<string>(() => {
    const path = window.location.pathname.toLowerCase();
    if (isAdminPath(path)) return 'admin';
    // Removed features: send old links to the vacancy list.
    if (REMOVED_PATHS.test(path)) {
      window.history.replaceState(null, '', '/');
      return 'vacancies';
    }
    const tab = tabFromPath(path);
    // '/vacancies' (and other list aliases) is the home page: normalise the address so the canonical URL is '/'.
    if (tab === 'vacancies' && path !== '/') {
      window.history.replaceState(window.history.state, '', '/' + window.location.search + window.location.hash);
    }
    return tab;
  });
  const [adminSubTab, setAdminSubTab] = useState<string>(() => {
    const path = window.location.pathname.toLowerCase();
    if (path.includes('vacancy-extractor')) return 'ai_vacancy_extractor';
    if (path.includes('quiz-generator')) return 'ai_quiz_generator';
    if (path.includes('ai-tools')) return 'ai_tools';
    if (path.includes('quizzes')) return 'quizzes';
    if (path.includes('vacancies')) return 'vacancies';
    if (path.includes('users')) return 'users';
    if (path.includes('team')) return 'team';
    if (path.includes('notifications')) return 'notifications';
    if (path.includes('activity')) return 'activity_logs';
    if (path.includes('settings')) return 'settings';
    return 'dashboard';
  });
  const [lang, setLang] = useState<Language>('en');

  // Dedicated vacancy detail page state
  const [activeDetailVacancy, setActiveDetailVacancy] = useState<Vacancy | null>(null);

  // Firebase Auth & User Role State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [, setAuthRefreshTick] = useState(0);
  const [userRole, setUserRole] = useState<AdminRole>('candidate');
  const [checkingRole, setCheckingRole] = useState<boolean>(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [subscription, setSubscription] = useState<UserSubscription | undefined>(undefined);
  // Phase 1 is free: with payments off, every feature is unlocked.
  const effectiveSubscription: UserSubscription | undefined = PAYMENTS_ENABLED
    ? subscription
    : {
        tier: 'pro',
        status: 'active',
        features: { unlimitedQuizzes: true, subjectiveAiEvaluator: true, downloadPdfNotes: true, priorityAlerts: true, detailedAnalytics: true }
      } as UserSubscription;
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [showNotificationCenterModal, setShowNotificationCenterModal] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [showMobileMoreDrawer, setShowMobileMoreDrawer] = useState(false);
  const [showBetaFeedbackModal, setShowBetaFeedbackModal] = useState(false);
  const [inAppUnreadCount, setInAppUnreadCount] = useState(0);

  // Fetch initial unread in-app notification count
  useEffect(() => {
    let isMounted = true;
    // Guests have no in-app feed: skip the call instead of collecting a 401.
    auth.authStateReady()
      .then(() => (auth.currentUser ? fetch('/api/notifications/in-app') : null))
      .then(res => (res && res.ok ? res.json() : null))
      .then(data => {
        if (isMounted && data && Array.isArray(data.notifications)) {
          const unread = data.notifications.filter((n: any) => !n.isRead).length;
          setInAppUnreadCount(unread);
        }
      })
      .catch(() => {
        // Quietly failover during initial network/server boot
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Quiz active launcher state
  const [activeQuizSetId, setActiveQuizSetId] = useState<string | undefined>(undefined);

  // Sync activeTab with URL pushState
  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    if (tab === 'admin') {
      // The admin URL is secret: ask the Worker for it (admins only) instead of using /admin.
      getAdminBase().then((base) => {
        if (base && window.location.pathname !== base) window.history.pushState({ tab }, '', base);
      });
      return;
    }
    const newPath = tab === 'vacancies' ? '/' : `/${tab}`;
    if (window.location.pathname !== newPath) {
      window.history.pushState({ tab }, '', newPath);
      // Pages with their own sub-routes (e.g. /syllabus/:exam) listen for this.
      window.dispatchEvent(new Event('ss:navigate'));
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      if (isAdminPath(path)) {
        setActiveTabState('admin');
        if (path.includes('vacancy-extractor')) setAdminSubTab('ai_vacancy_extractor');
        else if (path.includes('quiz-generator')) setAdminSubTab('ai_quiz_generator');
        else if (path.includes('ai-tools')) setAdminSubTab('ai_tools');
        else if (path.includes('quizzes')) setAdminSubTab('quizzes');
        else if (path.includes('vacancies')) setAdminSubTab('vacancies');
        else if (path.includes('users')) setAdminSubTab('users');
        else if (path.includes('team')) setAdminSubTab('team');
        else if (path.includes('notifications')) setAdminSubTab('notifications');
        else if (path.includes('activity')) setAdminSubTab('activity_logs');
        else if (path.includes('settings')) setAdminSubTab('settings');
      }
      else if (REMOVED_PATHS.test(path)) setActiveTabState('vacancies');
      else {
        const tab = tabFromPath(path);
        setActiveTabState(tab);
        if (tab === 'vacancy_detail') {
          // Back/forward onto a vacancy URL: reload that vacancy instead of falling through to 404.
          const slug = vacancySlugFromPath(path);
          fetch(`/api/vacancies/${encodeURIComponent(slug)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((v) => setActiveDetailVacancy(v || null))
            .catch(() => setActiveDetailVacancy(null));
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Dynamic SEO meta tags per active view
  useEffect(() => {
    if (activeTab === 'vacancies') {
      setPageSEO({
        title: lang === 'np'
          ? 'नेपाल सरकारी विज्ञापनहरू तथा लोक सेवा परीक्षा तयारी – SarkariSajha'
          : 'Official Nepal Government Vacancies 2026 – Lok Sewa, Banking & Public Service | SarkariSajha',
        description: 'Search official Nepal Lok Sewa Aayog, TSC, banking, and provincial vacancy notices. Instant qualification filter, syllabus guides, and application alerts.',
        canonicalUrl: `${window.location.origin}/`,
        ogType: 'website'
      });
    } else if (activeTab === 'about') {
      setPageSEO({
        title: lang === 'np' ? 'हाम्रो बारेमा – SarkariSajha' : 'About Us – SarkariSajha Nepal Job Portal',
        description: 'Learn about SarkariSajha mission to empower Nepal public service aspirants with open vacancy data and AI mock tests.',
        canonicalUrl: `${window.location.origin}/about`,
        ogType: 'website'
      });
    } else if (activeTab === 'privacy') {
      setPageSEO({
        title: lang === 'np' ? 'गोपनीयता नीति – SarkariSajha' : 'Privacy Policy & Data Security – SarkariSajha',
        description: 'Read the SarkariSajha candidate data privacy policy and security protocols.',
        canonicalUrl: `${window.location.origin}/privacy`,
        ogType: 'website'
      });
    } else if (activeTab === 'terms') {
      setPageSEO({
        title: lang === 'np' ? 'सेवाका सर्तहरू – SarkariSajha' : 'Terms of Service – SarkariSajha',
        description: 'Terms and conditions governing the use of SarkariSajha examination and recruitment portal.',
        canonicalUrl: `${window.location.origin}/terms`,
        ogType: 'website'
      });
    } else if (activeTab === 'disclaimer') {
      setPageSEO({
        title: lang === 'np' ? 'आधिकारिक अस्वीकरण – SarkariSajha' : 'Public Disclaimer – SarkariSajha',
        description: 'SarkariSajha independent non-government status disclaimer and verification guidelines.',
        canonicalUrl: `${window.location.origin}/disclaimer`,
        ogType: 'website'
      });
    } else if (activeTab === 'contact') {
      setPageSEO({
        title: lang === 'np' ? 'सम्पर्क तथा सहयोग – SarkariSajha' : 'Contact & Support Desk – SarkariSajha',
        description: 'Reach our Kathmandu editorial team and candidate helpline for questions or notice clarifications.',
        canonicalUrl: `${window.location.origin}/contact`,
        ogType: 'website'
      });
    } else if (activeTab === 'not_found') {
      setPageSEO({
        title: '404 Page Not Found – SarkariSajha',
        description: 'The requested page could not be found. Search open vacancies or explore syllabus guides.',
        canonicalUrl: `${window.location.origin}/404`,
        noIndex: true
      });
    } else if (activeTab === 'syllabus') {
      setPageSEO({
        title: lang === 'np'
          ? 'लोक सेवा पाठ्यक्रम तथा अध्ययन सामग्रीहरू – SarkariSajha'
          : 'Lok Sewa Aayog Syllabus, Exam Papers & Study Notes – SarkariSajha',
        description: 'Official PSC examination syllabus for Section Officer, Nayab Subba, Kharidar, Computer Officer, and Banking positions with chapter notes.',
        canonicalUrl: `${window.location.origin}/syllabus`,
        ogType: 'website'
      });
    } else if (activeTab === 'quizzes') {
      setPageSEO({
        title: lang === 'np'
          ? 'दैनिक लोक सेवा नमुना प्रश्नहरू तथा अनलाइन क्विज – SarkariSajha'
          : 'Daily Lok Sewa Mock Tests, GK Practice & PSC Quiz Lab – SarkariSajha',
        description: 'Practice timed Lok Sewa model questions with negative marking, instant answer explanations, and national candidate rankings.',
        canonicalUrl: `${window.location.origin}/quiz`,
        ogType: 'website'
      });

    } else if (activeTab === 'dashboard') {
      setPageSEO({
        title: 'Candidate Dashboard & Exam Preparation Hub – SarkariSajha',
        description: 'Personal candidate portal with saved vacancies, quiz performance analytics, and recent study materials.',
        canonicalUrl: `${window.location.origin}/dashboard`,
        ogType: 'website'
      });
    } else if (activeTab === 'admin') {
      setPageSEO({
        title: 'Editorial & Administration Portal – SarkariSajha',
        description: 'SarkariSajha editorial team portal for vacancy ingestion, AI question generation, and user management.',
        canonicalUrl: `${window.location.origin}${window.location.pathname}`,
        noIndex: true
      });
    }
  }, [activeTab, lang]);

  // Data Stores
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile>(GUEST_PROFILE);
  const [quizSets, setQuizSets] = useState<QuizSet[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [applications, setApplications] = useState<ApplicationTrack[]>([]);

  // Modals state declaration & Escape key closing for keyboard accessibility
  const [selectedVacancy, setSelectedVacancy] = useState<Vacancy | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showSheetsModal, setShowSheetsModal] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedVacancy) setSelectedVacancy(null);
        if (showProfileModal) setShowProfileModal(false);
        if (showSheetsModal) setShowSheetsModal(false);
        if (showAuthModal) setShowAuthModal(false);
        if (showSubscriptionModal) setShowSubscriptionModal(false);
        if (showNotificationCenterModal) setShowNotificationCenterModal(false);
        if (showInstallModal) setShowInstallModal(false);
        if (showMobileMoreDrawer) setShowMobileMoreDrawer(false);
        if (showBetaFeedbackModal) setShowBetaFeedbackModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedVacancy,
    showProfileModal,
    showSheetsModal,
    showAuthModal,
    showSubscriptionModal,
    showNotificationCenterModal,
    showInstallModal,
    showMobileMoreDrawer,
    showBetaFeedbackModal
  ]);
  const [loading, setLoading] = useState(true);

  // Track recently viewed helper
  const handleSelectVacancyWithTracking = (v: Vacancy) => {
    setSelectedVacancy(v);
    recordRecentlyViewed(v.id);
  };

  const handleOpenDetailWithTracking = (v: Vacancy) => {
    setActiveDetailVacancy(v);
    recordRecentlyViewed(v.id);
    const slug = v.slug || v.id;
    window.history.pushState({ tab: 'vacancy_detail', slug }, '', `/vacancies/${slug}`);
    setActiveTabState('vacancy_detail');
  };

  // Import Handler for Google Sheets
  const handleImportApplications = async (importedApps: Partial<ApplicationTrack>[]) => {
    if (!firebaseUser) {
      setShowAuthModal(true);
      return;
    }
    for (const appData of importedApps) {
      if (appData.vacancyId) {
        try {
          const saved = await (await firestoreService()).saveApplicationToFirestore(
            firebaseUser.uid,
            appData.vacancyId,
            appData.status || 'Bookmarked',
            appData.notes || 'Imported via Google Sheets',
            appData.feePaid || false
          );
          if (saved) {
            setApplications((prev) => [saved, ...prev.filter((a) => a.vacancyId !== saved.vacancyId)]);
          }
        } catch (e) {
          console.error('Import app error:', e);
        }
      }
    }
  };

  // Firebase Auth Listener & Firestore Profile / Role / Applications Sync
  useEffect(() => {
    setCheckingRole(true);
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthChecked(true);
      if (user) {
        const {
          getUserRoleFromFirestore,
          syncUserProfileToFirestore,
          fetchUserApplicationsFromFirestore,
          fetchUserQuizAttemptsFromFirestore,
        } = await firestoreService();
        // Fetch role from Firestore
        const role = await getUserRoleFromFirestore(user.uid);
        setUserRole(role);

        // Sync & fetch user profile from Firestore
        const firestoreProf = await syncUserProfileToFirestore(user.uid, {
          email: user.email,
          displayName: user.displayName,
          phoneNumber: user.phoneNumber
        });
        if (firestoreProf) {
          setUserProfile(firestoreProf);
        }

        // Fetch user's private applications from Firestore
        const userApps = await fetchUserApplicationsFromFirestore(user.uid);
        setApplications(userApps);

        // Fetch user's private quiz attempts from Firestore
        const userAttempts = await fetchUserQuizAttemptsFromFirestore(user.uid);
        // Signed-in users see only their own attempts (never the demo set).
        setQuizAttempts(userAttempts || []);
      } else {
        setUserRole('candidate');
        setUserProfile(GUEST_PROFILE);
        setApplications([]);
        setQuizAttempts([]);
      }
      setCheckingRole(false);
    });
    return () => unsubscribe();
  }, []);

  const handleQuizAttemptComplete = async (attempt: QuizAttempt) => {
    // The server persists the attempt (POST /api/quizzes/submit); show the returned one right away.
    setQuizAttempts((prev) => [attempt, ...prev.filter((a) => a.id !== attempt.id)]);
    if (firebaseUser) {
      // Re-read the user's own attempts (server is the only writer).
      try {
        const fresh = await (await firestoreService()).fetchUserQuizAttemptsFromFirestore(firebaseUser.uid);
        if (fresh.length > 0) {
          setQuizAttempts(fresh.some((a) => a.id === attempt.id) ? fresh : [attempt, ...fresh]);
        }
      } catch {
        // Keep the optimistic copy.
      }
    }
  };

  // Fetch initial data from server API (vacancies, quizzes, notifications, subscription)
  const loadInitialData = async () => {
    try {
      setLoading(true);
      await auth.authStateReady();
      const signedIn = !!auth.currentUser; // user-only endpoints are skipped for guests
      // The quiz catalogue is large and not needed for the first screen: it loads on demand
      // (quiz page, dashboard, syllabus) through the shared loadQuizSets() cache.
      const [vacRes, notifRes, subRes] = await Promise.all([
        fetch('/api/vacancies?flat=true').catch(() => null),
        signedIn ? fetch('/api/notifications').catch(() => null) : null,
        signedIn ? fetch('/api/user/subscription').catch(() => null) : null
      ]);

      const [vacData, notifData] = await Promise.all([
        vacRes && vacRes.ok ? vacRes.json().catch(() => []) : [],
        notifRes && notifRes.ok ? notifRes.json().catch(() => []) : []
      ]);

      if (subRes && subRes.ok) {
        const subData = await subRes.json().catch(() => null);
        if (subData?.tier) {
          setSubscription(subData);
        }
      }

      const list: Vacancy[] = Array.isArray(vacData) ? vacData : (vacData?.data || []);
      setVacancies(list);

      // Check if initial path was a vacancy detail page
      const path = window.location.pathname.toLowerCase();
      if (tabFromPath(path) === 'vacancy_detail') {
        const rawSlug = vacancySlugFromPath(path);
        if (rawSlug) {
          const found = list.find(v => v.slug === rawSlug || v.id === rawSlug);
          if (found) {
            setActiveDetailVacancy(found);
            setActiveTabState('vacancy_detail');
          } else {
            // Fetch individual vacancy from server endpoint
            fetch(`/api/vacancies/${encodeURIComponent(rawSlug)}`)
              .then(r => r.ok ? r.json() : null)
              .then(singleVac => {
                if (singleVac) {
                  setActiveDetailVacancy(singleVac);
                  setActiveTabState('vacancy_detail');
                }
              })
              .catch(e => console.error('Error fetching deep linked vacancy:', e));
          }
        }
      }
      if (Array.isArray(notifData)) setNotifications(notifData);
    } catch (err) {
      console.error('Error fetching initial app data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Quiz catalogue: fetched only for the pages that use it (shared, one download per page load).
  const needsQuizSets = activeTab === 'quizzes' || activeTab === 'dashboard';
  const [quizSetsLoaded, setQuizSetsLoaded] = useState(false);
  useEffect(() => {
    if (!needsQuizSets || quizSetsLoaded) return;
    let alive = true;
    loadQuizSets().then((list) => {
      if (!alive) return;
      setQuizSets(list);
      setQuizSetsLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [needsQuizSets, quizSetsLoaded]);

  // After the first screen has rendered, prefetch the next likely pages' code on idle.
  useEffect(() => {
    if (!loading) prefetchLikelyRoutes();
  }, [loading]);

  // Modals/drawers are code-split: mount each one the first time it opens.
  const [moreDrawerMounted, setMoreDrawerMounted] = useState(false);
  useEffect(() => {
    if (showMobileMoreDrawer) setMoreDrawerMounted(true);
  }, [showMobileMoreDrawer]);

  const bookmarkedIds = applications.map((a) => a.vacancyId);

  // Toggle Bookmark Handler (Requires Auth for persistent private save)
  const handleToggleBookmark = async (vacancy: Vacancy) => {
    if (!firebaseUser) {
      setShowAuthModal(true);
      return;
    }

    const existing = applications.find((a) => a.vacancyId === vacancy.id);
    if (existing) {
      // Delete from Firestore
      try {
        await (await firestoreService()).deleteApplicationFromFirestore(firebaseUser.uid, existing.id);
        setApplications((prev) => prev.filter((a) => a.id !== existing.id));
      } catch (e) {
        console.error(e);
      }
    } else {
      // Save to Firestore
      try {
        const saved = await (await firestoreService()).saveApplicationToFirestore(
          firebaseUser.uid,
          vacancy.id,
          'Bookmarked',
          '',
          false
        );
        if (saved) {
          setApplications((prev) => [saved, ...prev.filter((a) => a.vacancyId !== vacancy.id)]);
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleUpdateApplicationStatus = async (
    appId: string,
    status: ApplicationStatus,
    notes?: string,
    feePaid?: boolean
  ) => {
    if (!firebaseUser) {
      setShowAuthModal(true);
      return;
    }

    const targetApp = applications.find((a) => a.id === appId);
    if (!targetApp) return;

    try {
      const saved = await (await firestoreService()).saveApplicationToFirestore(
        firebaseUser.uid,
        targetApp.vacancyId,
        status,
        notes !== undefined ? notes : targetApp.notes || '',
        feePaid !== undefined ? feePaid : targetApp.feePaid
      );
      if (saved) {
        setApplications((prev) => prev.map((a) => (a.id === appId ? saved : a)));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemoveApplication = async (appId: string) => {
    if (!firebaseUser) {
      setShowAuthModal(true);
      return;
    }

    try {
      await (await firestoreService()).deleteApplicationFromFirestore(firebaseUser.uid, appId);
      setApplications((prev) => prev.filter((a) => a.id !== appId));
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateProfile = async (updated: UserProfile) => {
    setUserProfile(updated);
    if (firebaseUser) {
      await (await firestoreService()).updateUserProfileInFirestore(firebaseUser.uid, updated);
    }
  };

  const handleRefreshVacancies = async () => {
    // Called after admin changes: skip the browser's short HTTP cache.
    const res = await fetch('/api/vacancies?flat=true', { cache: 'no-store' });
    const data = await res.json();
    if (Array.isArray(data)) setVacancies(data);
  };

  const handleRefreshNotifications = async () => {
    const res = await fetch('/api/notifications');
    const data = await res.json();
    if (Array.isArray(data)) setNotifications(data);
  };

  const handleReloadUser = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      setFirebaseUser(auth.currentUser);
      setAuthRefreshTick((t) => t + 1);
    }
  };

  const isUnverifiedEmail = !!(firebaseUser && firebaseUser.email && !firebaseUser.emailVerified);

  return (
    <div className="sky-canvas min-h-screen text-ink dark:text-slate-100 font-sans antialiased selection:bg-sky-200 selection:text-ink transition-colors duration-200">
      {/* Dynamic Offline / Connection Status Banner */}
      <OfflineStatusBar lang={lang} />

      {/* Header (the admin panel has its own) */}
      {activeTab !== 'admin' && <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        lang={lang}
        setLang={setLang}
        theme={theme}
        setTheme={setTheme}
        userProfile={userProfile}
        onOpenProfile={() => setShowProfileModal(true)}
        notifications={notifications}
        firebaseUser={firebaseUser}
        userRole={userRole}
        isAdmin={['editor', 'admin', 'super_admin'].includes(userRole)}
        onOpenAuth={() => setShowAuthModal(true)}
        onOpenSubscription={PAYMENTS_ENABLED ? () => setShowSubscriptionModal(true) : undefined}
        onOpenNotificationCenter={() => setShowNotificationCenterModal(true)}
        onOpenInstallPrompt={() => setShowInstallModal(true)}
        onOpenBetaFeedback={() => setShowBetaFeedbackModal(true)}
        unreadInAppCount={inAppUnreadCount}
        subscription={effectiveSubscription}
      />}

      {/* Non-dismissible Global Email Verification Banner */}
      {isUnverifiedEmail && (
        <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 text-white shadow-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-2">
              <span className="p-1 bg-white/20 rounded-full">⚠️</span>
              <span>
                {lang === 'np'
                  ? `तपाईंको इमेल (${firebaseUser?.email}) अझै पुष्टी भएको छैन। संवेदनशील क्षेत्रहरू सुरक्षित गर्न कृपया इमेल पुष्टी गर्नुहोस्।`
                  : `Your email address (${firebaseUser?.email}) is unverified. Verification is required to access protected account features.`}
              </span>
            </div>
            <button
              onClick={() => setShowAuthModal(true)}
              className="px-3 py-1 bg-white text-amber-900 font-bold rounded-lg shadow-xs hover:bg-amber-50 transition shrink-0"
            >
              {lang === 'np' ? 'इमेल पुष्टी गर्नुहोस्' : 'Verify Email Now'}
            </button>
          </div>
        </div>
      )}

      {/* Published announcement: slim, dismissible strip (not a modal) */}
      {activeTab !== 'admin' && <AnnouncementPopupModal lang={lang} />}

      {/* Main Content Area */}
      <main
        className={
          activeTab === 'admin'
            ? ''
            : 'max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 lg:pb-12'
        }
      >
        {loading ? (
          activeTab === 'vacancy_detail' ? <VacancyDetailSkeleton /> : <PageSkeleton label={lang === 'np' ? 'लोड हुँदैछ' : 'Loading'} />
        ) : (
          <Suspense
            fallback={
              activeTab === 'vacancy_detail' ? <VacancyDetailSkeleton /> : <PageSkeleton label={lang === 'np' ? 'लोड हुँदैछ' : 'Loading'} />
            }
          >
            {activeTab === 'vacancy_detail' && (
              activeDetailVacancy ? (
                <VacancyDetailPage
                  onOpenAuth={() => setShowAuthModal(true)}
                  vacancy={activeDetailVacancy}
                  userProfile={userProfile}
                  lang={lang}
                  onBack={() => setActiveTab('vacancies')}
                  onBookmark={handleToggleBookmark}
                  isBookmarked={bookmarkedIds.includes(activeDetailVacancy.id)}
                  onOpenSyllabus={() => setActiveTab('syllabus')}
                />
              ) : (
                <div className="py-16 text-center space-y-4">
                  <Character pose="search" size={140} className="mx-auto ss-ch-pop" />
                  <p className="text-slate-500 text-sm">Notice not found or currently under editorial review.</p>
                  <button
                    onClick={() => setActiveTab('vacancies')}
                    className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold"
                  >
                    Back to All Vacancies
                  </button>
                </div>
              )
            )}

            {activeTab === 'vacancies' && (
              <VacancyList
                vacancies={vacancies}
                userProfile={userProfile}
                lang={lang}
                onSelectVacancy={(v) => {
                  handleOpenDetailWithTracking(v);
                }}
                onBookmark={handleToggleBookmark}
                bookmarkedIds={bookmarkedIds}
              />
            )}

            {activeTab === 'dashboard' && (
              <Dashboard
                vacancies={vacancies}
                userProfile={userProfile}
                applications={applications}
                quizSets={quizSets}
                quizAttempts={quizAttempts}
                notifications={notifications}
                lang={lang}
                firebaseUser={firebaseUser}
                onOpenAuth={() => setShowAuthModal(true)}
                onOpenProfile={() => setShowProfileModal(true)}
                onSelectVacancy={(v) => {
                  handleOpenDetailWithTracking(v);
                }}
                onToggleSaveVacancy={async (vacId) => {
                  const vac = vacancies.find((v) => v.id === vacId);
                  if (vac) {
                    await handleToggleBookmark(vac);
                    return true;
                  }
                  return false;
                }}
                onStartQuiz={(qSetId) => {
                  setActiveQuizSetId(qSetId);
                  setActiveTab('quizzes');
                }}
                onNavigateTab={(tab) => setActiveTab(tab)}
                subscription={effectiveSubscription}
                onOpenSubscription={PAYMENTS_ENABLED ? () => setShowSubscriptionModal(true) : undefined}
                onUpdateProfile={handleUpdateProfile}
                onUpdateApplicationStatus={handleUpdateApplicationStatus}
                onRemoveApplication={handleRemoveApplication}
              />
            )}

            {activeTab === 'syllabus' && (
              <SyllabusBrowser
                lang={lang}
                onLaunchQuiz={(id) => {
                  setActiveQuizSetId(id || undefined);
                  setActiveTab('quizzes');
                }}
                subscription={effectiveSubscription}
                onOpenUpgrade={PAYMENTS_ENABLED ? () => setShowSubscriptionModal(true) : undefined}
                signedIn={!!firebaseUser}
                authChecked={authChecked}
                onOpenAuth={() => setShowAuthModal(true)}
              />
            )}

            {activeTab === 'quizzes' && !quizSetsLoaded && <PageSkeleton label={lang === 'np' ? 'लोड हुँदैछ' : 'Loading'} />}
            {activeTab === 'quizzes' && quizSetsLoaded && (
              <QuizEngine
                quizSets={quizSets}
                lang={lang}
                userProfile={userProfile}
                onAttemptComplete={handleQuizAttemptComplete}
                attempts={quizAttempts}
                initialQuizSetId={activeQuizSetId}
                signedIn={!!firebaseUser}
                onOpenAuth={() => setShowAuthModal(true)}
              />
            )}

            {activeTab === 'about' && (
              <AboutPage
                lang={lang}
                onNavigateHome={() => setActiveTab('vacancies')}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'privacy' && (
              <PrivacyPage
                lang={lang}
                onNavigateHome={() => setActiveTab('vacancies')}
              />
            )}

            {activeTab === 'terms' && (
              <TermsPage
                lang={lang}
                onNavigateHome={() => setActiveTab('vacancies')}
              />
            )}

            {activeTab === 'disclaimer' && (
              <DisclaimerPage
                lang={lang}
                onNavigateHome={() => setActiveTab('vacancies')}
              />
            )}

            {activeTab === 'contact' && (
              <ContactPage
                lang={lang}
                onNavigateHome={() => setActiveTab('vacancies')}
              />
            )}

            {activeTab === 'not_found' && (
              <NotFoundPage
                lang={lang}
                onNavigateHome={() => setActiveTab('vacancies')}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'admin' && (
              <Suspense fallback={<div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6"><PageSkeleton label="Loading admin" /></div>}>
              {checkingRole ? (
                <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
                  <PageSkeleton label="Checking access" />
                </div>
              ) : !firebaseUser ? (
                <AdminLayout
                  user={null}
                  role="candidate"
                  lang={lang}
                  onExitAdmin={() => setActiveTab('vacancies')}
                  activeTab={adminSubTab}
                  setActiveTab={setAdminSubTab}
                >
                  <UnauthorizedAccess
                    user={null}
                    role="candidate"
                    lang={lang}
                    onNavigateHome={() => setActiveTab('vacancies')}
                    onOpenAuthModal={() => setShowAuthModal(true)}
                  />
                </AdminLayout>
              ) : !['editor', 'admin', 'super_admin'].includes(userRole) ? (
                <AdminLayout
                  user={firebaseUser}
                  role={userRole}
                  lang={lang}
                  onExitAdmin={() => setActiveTab('vacancies')}
                  activeTab={adminSubTab}
                  setActiveTab={setAdminSubTab}
                >
                  <UnauthorizedAccess
                    user={firebaseUser}
                    role={userRole}
                    lang={lang}
                    onNavigateHome={() => setActiveTab('vacancies')}
                    onOpenAuthModal={() => setShowAuthModal(true)}
                    onRoleUpdated={(newRole) => setUserRole(newRole)}
                  />
                </AdminLayout>
              ) : (
                <AdminLayout
                  user={firebaseUser}
                  role={userRole}
                  lang={lang}
                  onExitAdmin={() => setActiveTab('vacancies')}
                  activeTab={adminSubTab}
                  setActiveTab={setAdminSubTab}
                >
                  <Suspense fallback={<PageSkeleton label="Loading Editorial Management Console..." />}>
                    <AdminMfaGate user={firebaseUser} lang={lang} onExit={() => setActiveTab('vacancies')}>
                    <AdminPortal
                      vacancies={vacancies}
                      lang={lang}
                      user={firebaseUser}
                      userRole={userRole}
                      activeTab={adminSubTab}
                      setActiveTab={setAdminSubTab}
                      onAddVacancy={(newV) => setVacancies((prev) => [newV, ...prev])}
                      onUpdateVacancy={(updatedV) => setVacancies((prev) => prev.map((v) => v.id === updatedV.id ? updatedV : v))}
                      onDeleteVacancy={(id) => setVacancies((prev) => prev.filter((v) => v.id !== id))}
                      onRefreshVacancies={handleRefreshVacancies}
                    />
                    </AdminMfaGate>
                  </Suspense>
                </AdminLayout>
              )}
              </Suspense>
            )}
          </Suspense>
        )}
      </main>

      {/* Footer (User facing) — hidden while the page is still in its initial loading state */}
      {activeTab !== 'admin' && !loading && (
        <Footer
          lang={lang}
          setLang={setLang}
          theme={theme}
          setTheme={setTheme}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenInstallPrompt={() => setShowInstallModal(true)}
        />
      )}

      {/* Modals (code-split; fallback null so nothing flashes while a chunk loads) */}
      <Suspense fallback={null}>
      {selectedVacancy && (
        <VacancyDetailModal
          vacancy={selectedVacancy}
          userProfile={userProfile}
          lang={lang}
          onClose={() => setSelectedVacancy(null)}
          onBookmark={handleToggleBookmark}
          isBookmarked={bookmarkedIds.includes(selectedVacancy.id)}
        />
      )}

      {showProfileModal && (
        <ProfileModal
          userProfile={userProfile}
          lang={lang}
          onClose={() => setShowProfileModal(false)}
          onSave={handleUpdateProfile}
          quizAttempts={firebaseUser ? quizAttempts : undefined}
          onOpenProgress={() => { setShowProfileModal(false); setActiveTab('dashboard'); }}
        />
      )}

      {emailLinkPending && (
        <Suspense fallback={null}>
          <EmailLinkSignInPrompt lang={lang} />
        </Suspense>
      )}

      {showAuthModal && (
        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          lang={lang}
          currentUser={firebaseUser}
        />
      )}

      {showSubscriptionModal && <SubscriptionModal
        isOpen={showSubscriptionModal}
        onClose={() => setShowSubscriptionModal(false)}
        lang={lang}
        currentSubscription={subscription}
        onSubscriptionUpdated={(sub) => setSubscription(sub)}
      />}

      {showNotificationCenterModal && <UserNotificationCenterModal
        isOpen={showNotificationCenterModal}
        onClose={() => setShowNotificationCenterModal(false)}
        lang={lang}
        onUnreadCountChange={(cnt) => setInAppUnreadCount(cnt)}
        onSelectVacancy={(vId) => {
          const v = vacancies.find(item => item.id === vId);
          if (v) {
            handleOpenDetailWithTracking(v);
          }
        }}
        onNavigateTab={(tab) => setActiveTab(tab)}
      />}
      </Suspense>

      {/* PWA Install Prompt Banner & Modal (banner suppressed on the AI chat page) */}
      {activeTab !== 'admin' && (
        <PwaInstallPrompt
          lang={lang}
          showBanner={!loading}
          isOpenModal={showInstallModal}
          onCloseModal={() => setShowInstallModal(false)}
        />
      )}

      {/* Mobile Bottom Navigation Bar */}
      {activeTab !== 'admin' && (
        <MobileNavigationBar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          lang={lang}
          onOpenMoreDrawer={() => setShowMobileMoreDrawer(true)}
          unreadCount={inAppUnreadCount}
        />
      )}

      {/* Mobile More Features Drawer (stays mounted after the first open so it can animate closed) */}
      <Suspense fallback={null}>
      {moreDrawerMounted && <MobileMoreDrawer
        isOpen={showMobileMoreDrawer}
        onClose={() => setShowMobileMoreDrawer(false)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        lang={lang}
        setLang={setLang}
        theme={theme}
        setTheme={setTheme}
        userProfile={userProfile}
        onOpenProfile={() => setShowProfileModal(true)}
        firebaseUser={firebaseUser}
        isAdmin={['editor', 'admin', 'super_admin'].includes(userRole)}
        userRole={userRole}
        onOpenAuth={() => setShowAuthModal(true)}
        onOpenSubscription={PAYMENTS_ENABLED ? () => setShowSubscriptionModal(true) : undefined}
        onOpenInstallPrompt={() => setShowInstallModal(true)}
        onOpenBetaFeedback={() => setShowBetaFeedbackModal(true)}
        unreadInAppCount={inAppUnreadCount}
        subscription={effectiveSubscription}
      />}

      {/* Beta Feedback & Survey Modal */}
      {showBetaFeedbackModal && <BetaFeedbackModal
        isOpen={showBetaFeedbackModal}
        onClose={() => setShowBetaFeedbackModal(false)}
        lang={lang}
        userEmail={userProfile.email}
        userId={userProfile.id}
      />}
      </Suspense>

    </div>
  );
}
