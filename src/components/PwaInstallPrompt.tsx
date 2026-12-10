import React, { useState, useEffect } from 'react';
import { Download, X, Share, PlusSquare, Smartphone } from 'lucide-react';
import { BrandMark } from './Header';
import { Language } from '../types';
import { isPwaInstalled, isIosDevice, isAndroidDevice } from '../lib/pwa';

interface PwaInstallPromptProps {
  lang: Language;
  isOpenModal?: boolean;
  onCloseModal?: () => void;
  /** Parent can suppress the floating banner (e.g. on the AI chat page). The modal still works. */
  showBanner?: boolean;
}

/** The Android app (Flutter build) served from /public/downloads. */
const ANDROID_APK_FILE = 'SarkariSajha.apk';
/** Main download: GitHub Releases ("latest" always points at the newest release asset). */
const ANDROID_APK_URL = `https://github.com/guptanitesh3737/Sarkari-Sajha/releases/latest/download/${ANDROID_APK_FILE}`;
/** Second server (Cloudflare R2 via the Worker, resumable) if GitHub is slow or blocked. */
const ANDROID_APK_MIRROR = `/downloads/${ANDROID_APK_FILE}`;
const ANDROID_APK_SIZE = '10 MB';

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
    showBanner && isEngaged && !isInstalled && !isDismissed && !isOpenModal && !showIosGuide && (!!deferredPrompt || isIosDevice() || isAndroidDevice());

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
    const isAndroid = isAndroidDevice();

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
            <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-white/10 flex items-center justify-center shrink-0"><BrandMark className="w-3/5 h-3/5" /></div>
            <div>
              <h3 className="text-lg font-bold tracking-tight">SarkariSajha App</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'np' ? 'जागिर, पाठ्यक्रम र क्विज — एउटै एपमा' : 'Jobs, syllabus and quizzes in one app'}
              </p>
            </div>
          </div>

          {isIos ? (
            <div className="space-y-3 bg-blue-50/70 dark:bg-blue-950/40 p-4 rounded-2xl text-xs text-blue-950 dark:text-blue-200">
              <p className="text-[12px] text-blue-900/80 dark:text-blue-200/80">
                {lang === 'np'
                  ? 'iPhone एप चाँडै आउँदैछ। अहिलेका लागि वेबसाइटलाई होम स्क्रिनमा राख्नुहोस्:'
                  : 'The iPhone app is coming soon. For now, add the website to your Home Screen:'}
              </p>
              <ol className="space-y-2 pl-4 list-decimal marker:font-bold marker:text-blue-600">
                <li>
                  {lang === 'np' ? 'Safari को शेयर बटन (' : 'Tap the Safari Share button ('}
                  <Share className="w-3.5 h-3.5 inline mx-1 text-blue-600" />
                  {lang === 'np' ? ') थिच्नुहोस्।' : ').'}
                </li>
                <li>
                  {lang === 'np' ? '"Add to Home Screen" (' : 'Choose "Add to Home Screen" ('}
                  <PlusSquare className="w-3.5 h-3.5 inline mx-1 text-blue-600" />
                  {lang === 'np' ? ') छान्नुहोस्।' : ').'}
                </li>
                <li>{lang === 'np' ? 'माथि दायाँको "Add" थिच्नुहोस्।' : 'Tap "Add" in the top-right corner.'}</li>
              </ol>
            </div>
          ) : !isAndroid ? (
            <div className="space-y-4">
              <div className="flex gap-3 bg-sky-50/70 dark:bg-white/5 p-4 rounded-2xl text-xs text-slate-700 dark:text-slate-300">
                <Smartphone className="w-5 h-5 text-sky-600 shrink-0" />
                <div className="space-y-1.5">
                  <p className="font-semibold text-slate-900 dark:text-white text-[13px]">
                    {lang === 'np' ? 'एप एन्ड्रोइड फोनका लागि हो' : 'The app is for Android phones'}
                  </p>
                  <p>
                    {lang === 'np'
                      ? 'आफ्नो फोनमा यो वेबसाइट खोल्नुहोस्, अनि "एप इन्स्टल गर्नुहोस्" थिच्नुहोस्:'
                      : 'Open this website on your phone and tap "Install the app":'}
                  </p>
                  <p className="font-mono text-[12px] text-sky-700 dark:text-sky-300 break-all">{window.location.host}</p>
                </div>
              </div>
              {!isInstalled && deferredPrompt && (
                <button
                  onClick={handleInstallClick}
                  disabled={isInstalling}
                  className="w-full py-3 font-semibold text-sm rounded-full transition flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-ink dark:bg-white/10 dark:text-white disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>{lang === 'np' ? 'यो कम्प्युटरमा वेबसाइट एप राख्नुहोस्' : 'Add the website app to this computer'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <a
                href={ANDROID_APK_URL}
                rel="noopener"
                className="w-full py-3.5 font-bold text-sm rounded-full transition flex items-center justify-center gap-2 bg-ink hover:bg-black text-white dark:bg-white dark:text-ink"
              >
                <Download className="w-4 h-4" />
                <span>{lang === 'np' ? 'एन्ड्रोइड एप डाउनलोड गर्नुहोस्' : 'Download the Android app'}</span>
              </a>
              <p className="-mt-2 text-[11px] text-center text-slate-500 dark:text-slate-400">
                APK · {ANDROID_APK_SIZE} · {lang === 'np' ? 'निःशुल्क' : 'Free'} ·{' '}
                <a href={ANDROID_APK_MIRROR} download={ANDROID_APK_FILE} className="underline hover:text-sky-700 dark:hover:text-sky-300">
                  {lang === 'np' ? 'ढिलो भयो? अर्को सर्भरबाट' : 'Slow? Try the other server'}
                </a>
              </p>

              <ol className="space-y-2 bg-sky-50/70 dark:bg-white/5 p-4 rounded-2xl text-xs text-slate-700 dark:text-slate-300 list-decimal pl-8 marker:font-bold marker:text-sky-600">
                <li>{lang === 'np' ? 'माथिको बटन थिचेर फाइल डाउनलोड गर्नुहोस्।' : 'Tap the button above to download the file.'}</li>
                <li>{lang === 'np' ? 'डाउनलोड भएको फाइल खोल्नुहोस्।' : 'Open the downloaded file.'}</li>
                <li>
                  {lang === 'np'
                    ? 'फोनले सोधेमा "यो स्रोतबाट इन्स्टल गर्न दिनुहोस्" खोल्नुहोस्, अनि Install थिच्नुहोस्।'
                    : 'If your phone asks, allow "Install unknown apps" for this browser, then tap Install.'}
                </li>
              </ol>

              {!isInstalled && deferredPrompt && (
                <button
                  onClick={handleInstallClick}
                  disabled={isInstalling}
                  className="w-full text-center text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline disabled:opacity-50"
                >
                  {lang === 'np' ? 'वा वेबसाइटलाई होम स्क्रिनमा राख्नुहोस्' : 'Or add the website to your home screen'}
                </button>
              )}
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
        {isAndroidDevice()
          ? (lang === 'np' ? 'सरकारी साझा एप डाउनलोड गर्नुहोस्' : 'Get the SarkariSajha app')
          : (lang === 'np' ? 'सरकारी साझा एप इन्स्टल गर्नुहोस्' : 'Install the SarkariSajha app')}
      </p>
      <button
        onClick={isAndroidDevice() ? () => setShowIosGuide(true) : handleInstallClick}
        className="h-8 px-3.5 rounded-full bg-ink dark:bg-white text-white dark:text-ink text-xs font-medium shrink-0"
      >
        {isAndroidDevice() ? (lang === 'np' ? 'डाउनलोड' : 'Download') : (lang === 'np' ? 'इन्स्टल' : 'Install')}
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
