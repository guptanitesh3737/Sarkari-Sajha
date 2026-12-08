import React, { useState, useEffect } from 'react';
import { Download, X, Share, PlusSquare, Smartphone, CheckCircle } from 'lucide-react';
import { BrandMark } from './Header';
import { Language } from '../types';
import { isPwaInstalled, isIosDevice } from '../lib/pwa';

interface PwaInstallPromptProps {
  lang: Language;
  isOpenModal?: boolean;
  onCloseModal?: () => void;
  /** Parent can suppress the floating banner (e.g. on the AI chat page). The modal still works. */
  showBanner?: boolean;
}

const DISMISS_KEY = 'sarkarisajha_pwa_banner_dismissed_at';
const VISITS_KEY = 'sarkarisajha_visit_count';
const SESSION_KEY = 'sarkarisajha_visit_counted';
const DISMISS_MS = 14 * 24 * 60 * 60 * 1000;
const ENGAGEMENT_DELAY_MS = 60 * 1000;
/** Vertical space reserved (CSS var read by the Footer) while the banner is visible. */
const BANNER_SPACE = '4rem';

/** Counts one visit per browser session and returns the running total. */
function countVisit(): number {
  try {
    let visits = parseInt(localStorage.getItem(VISITS_KEY) || '0', 10) || 0;
    if (!sessionStorage.getItem(SESSION_KEY)) {
      visits += 1;
      localStorage.setItem(VISITS_KEY, String(visits));
      sessionStorage.setItem(SESSION_KEY, '1');
    }
    return visits;
  } catch {
    return 1;
  }
}

function recentlyDismissed(): boolean {
  try {
    const at = parseInt(localStorage.getItem(DISMISS_KEY) || '0', 10);
    return !!at && Date.now() - at < DISMISS_MS;
  } catch {
    return false;
  }
}

export const PwaInstallPrompt: React.FC<PwaInstallPromptProps> = ({
  lang,
  isOpenModal = false,
  onCloseModal,
  showBanner = true
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const [showIosGuide, setShowIosGuide] = useState<boolean>(false);
  const [isInstalling, setIsInstalling] = useState<boolean>(false);
  const [isEngaged, setIsEngaged] = useState<boolean>(false);

  useEffect(() => {
    setIsInstalled(isPwaInstalled());

    setIsDismissed(recentlyDismissed());

    // Only offer the banner to engaged users: a returning visit, or 60s on site.
    let engagementTimer: number | undefined;
    if (countVisit() >= 2) {
      setIsEngaged(true);
    } else {
      engagementTimer = window.setTimeout(() => setIsEngaged(true), ENGAGEMENT_DELAY_MS);
    }

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      console.log('[SarkariSajha PWA] App successfully installed!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (engagementTimer) window.clearTimeout(engagementTimer);
    };
  }, []);

  // Banner is useful only where installing is actually possible.
  const bannerVisible =
    showBanner && isEngaged && !isInstalled && !isDismissed && !isOpenModal && !showIosGuide && (!!deferredPrompt || isIosDevice());

  // Reserve space at the page bottom (Footer reads --pwa-banner-space) so the banner never covers content.
  useEffect(() => {
    const root = document.documentElement;
    if (bannerVisible) root.style.setProperty('--pwa-banner-space', BANNER_SPACE);
    else root.style.removeProperty('--pwa-banner-space');
    return () => {
      root.style.removeProperty('--pwa-banner-space');
    };
  }, [bannerVisible]);

  const handleInstallClick = async () => {
    if (isIosDevice()) {
      setShowIosGuide(true);
      return;
    }

    if (!deferredPrompt) {
      // Fallback for browsers where prompt isn't directly exposed or already prompted
      setShowIosGuide(true);
      return;
    }

    setIsInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        console.log('[SarkariSajha PWA] User accepted installation prompt');
        setIsInstalled(true);
      } else {
        console.log('[SarkariSajha PWA] User dismissed installation prompt');
      }
      setDeferredPrompt(null);
    } catch (err) {
      console.error('[SarkariSajha PWA] Installation error:', err);
    } finally {
      setIsInstalling(false);
    }
  };

  const handleDismissBanner = () => {
    setIsDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch (e) {
      console.warn('LocalStorage write error:', e);
    }
  };

  // Full Modal view (when user taps "Install App" from settings or menu)
  if (isOpenModal || showIosGuide) {
    const isIos = isIosDevice();

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200 bg-ink/30 backdrop-blur-sm">
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 max-w-md w-full space-y-5 text-slate-900 dark:text-white relative shadow-soft ring-1 ring-black/[0.03] dark:ring-white/10">
          <button
            onClick={() => {
              setShowIosGuide(false);
              if (onCloseModal) onCloseModal();
            }}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>

          {/* App Header Emblem */}
          <div className="flex items-center gap-3.5 pt-1">
            <div className="w-12 h-12 rounded-full bg-sky-100 dark:bg-white/10 flex items-center justify-center shrink-0"><BrandMark className="w-3/5 h-3/5" /></div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black tracking-tight">SarkariSajha App</h3>
                <span className="bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 text-[10px] px-2 py-0.5 rounded font-mono font-bold">
                  PWA
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'np' ? 'अफिसियल मोबाइल तथा डेस्कटप एप' : 'Official Progressive Web Application'}
              </p>
            </div>
          </div>

          {/* Features Checklist */}
          <div className="bg-sky-50/70 dark:bg-white/5 p-4 rounded-2xl space-y-2.5 text-xs">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{lang === 'np' ? 'तत्काल १-क्लिक होमस्क्रिन पहुँच' : 'Instant 1-tap Home Screen access'}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{lang === 'np' ? 'अफलाइन पाठ्यक्रम तथा मोडल प्रश्न अभ्यास' : 'Offline syllabus & quiz practice'}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{lang === 'np' ? 'छिटो र डेटा बचत हुने अनुभव' : 'Ultra fast, data-saving caching engine'}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{lang === 'np' ? 'नयाँ विज्ञापनहरूको तुरुन्त अलर्ट' : 'Instant vacancy & exam deadline alerts'}</span>
            </div>
          </div>

          {/* Guide for iOS Safari vs Android Chrome */}
          {isIos ? (
            <div className="space-y-3 bg-blue-50/70 dark:bg-blue-950/40 p-4 rounded-2xl text-xs text-blue-950 dark:text-blue-200">
              <h4 className="font-bold flex items-center gap-1.5 text-blue-900 dark:text-blue-300">
                <Smartphone className="w-4 h-4" />
                <span>{lang === 'np' ? 'iPhone / Safari मा कसरी इन्स्टल गर्ने:' : 'How to install on iPhone & iPad (Safari):'}</span>
              </h4>
              <ol className="space-y-2 pl-4 list-decimal marker:font-bold marker:text-blue-600">
                <li>
                  {lang === 'np'
                    ? 'Safari को तल रहेको शेयर बटन (Share Icon '
                    : 'Tap the Safari Share button ('}
                  <Share className="w-3.5 h-3.5 inline mx-1 text-blue-600" />
                  {lang === 'np' ? ') मा थिच्नुहोस्।' : ') at the bottom toolbar.'}
                </li>
                <li>
                  {lang === 'np'
                    ? 'तल स्क्रोल गरी "Add to Home Screen" ('
                    : 'Scroll down and select "Add to Home Screen" ('}
                  <PlusSquare className="w-3.5 h-3.5 inline mx-1 text-blue-600" />
                  {lang === 'np' ? ') मा ट्याप गर्नुहोस्।' : ').'}
                </li>
                <li>
                  {lang === 'np'
                    ? 'माथि दायाँको "Add" मा थिच्नुहोस्।'
                    : 'Tap "Add" in the top-right corner to finish.'}
                </li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                onClick={handleInstallClick}
                disabled={isInstalling || isInstalled}
                className="w-full py-3.5 disabled:opacity-50 font-bold text-sm rounded-full transition flex items-center justify-center gap-2 cursor-pointer bg-ink hover:bg-black text-white dark:bg-white dark:text-ink"
              >
                <Download className="w-4 h-4" />
                <span>
                  {isInstalled
                    ? (lang === 'np' ? 'एप पहिले नै इन्स्टल भइसकेको छ' : 'App is already installed')
                    : isInstalling
                    ? (lang === 'np' ? 'इन्स्टल हुँदैछ...' : 'Installing...')
                    : (lang === 'np' ? 'मोबाइल / कम्प्युटरमा इन्स्टल गर्नुहोस्' : 'Install SarkariSajha Now')}
                </span>
              </button>

              <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                {lang === 'np'
                  ? 'कुनै प्ले स्टोर डाउनलोड आवश्यक पर्दैन • सुरक्षित सिधा इन्स्टलेसन'
                  : 'Zero Play Store storage waste • Official Google Chrome / PWA verified'}
              </p>
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              onClick={() => {
                setShowIosGuide(false);
                if (onCloseModal) onCloseModal();
              }}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs rounded-full transition"
            >
              {lang === 'np' ? 'बन्द गर्नुहोस्' : 'Dismiss'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!bannerVisible) {
    return null;
  }

  // Compact single-row banner. On mobile it sits just above the bottom nav
  // (nav: 0.75rem gap + 3.75rem bar + safe-area inset); on desktop bottom-right.
  return (
    <div
      role="complementary"
      aria-label={lang === 'np' ? 'एप इन्स्टल' : 'Install app'}
      className="fixed z-30 left-3 right-3 sm:left-auto sm:right-5 sm:w-80 bottom-[calc(env(safe-area-inset-bottom)_+_5rem)] lg:bottom-5 flex items-center gap-2.5 h-12 pl-1.5 pr-1 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-soft ring-1 ring-black/[0.05] dark:ring-white/10 text-ink dark:text-white"
    >
      <span className="w-9 h-9 rounded-full bg-sky-100 dark:bg-white/10 inline-flex items-center justify-center shrink-0">
        <BrandMark className="w-5 h-5" />
      </span>
      <p className="min-w-0 flex-1 text-[13px] font-medium truncate">
        {lang === 'np' ? 'सरकारी साझा एप इन्स्टल गर्नुहोस्' : 'Install the SarkariSajha app'}
      </p>
      <button
        onClick={handleInstallClick}
        className="h-8 px-3.5 rounded-full bg-ink dark:bg-white text-white dark:text-ink text-xs font-medium shrink-0"
      >
        {lang === 'np' ? 'इन्स्टल' : 'Install'}
      </button>
      <button
        onClick={handleDismissBanner}
        className="w-8 h-8 inline-flex items-center justify-center rounded-full text-ink-soft hover:text-ink hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
        title={lang === 'np' ? 'पछि' : 'Later'}
        aria-label={lang === 'np' ? 'बन्द गर्नुहोस्' : 'Dismiss'}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
