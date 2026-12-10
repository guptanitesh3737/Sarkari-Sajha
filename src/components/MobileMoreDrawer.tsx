import React, { useEffect, useRef, useState } from 'react';
import {
  ShieldAlert,
  Crown,
  Download,
  Languages,
  MessageSquare,
  Mail,
  Info,
  LogOut,
  ChevronRight,
  User as UserIcon,
  type LucideIcon
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { Language, UserProfile, Theme, UserSubscription } from '../types';
import { t } from '../utils/translations';
import { L } from '../utils/ui';
import { isPwaInstalled } from '../lib/pwa';
import '../styles/more.css';

interface MobileMoreDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  lang: Language;
  setLang: (lang: Language) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  userProfile: UserProfile;
  onOpenProfile: () => void;
  firebaseUser: FirebaseUser | null;
  isAdmin?: boolean;
  userRole?: string;
  onOpenAuth: () => void;
  onOpenSheetsModal?: () => void;
  onOpenSubscription?: () => void;
  onOpenInstallPrompt?: () => void;
  onOpenBetaFeedback?: () => void;
  unreadInAppCount?: number;
  subscription?: UserSubscription;
}

const CLOSE_MS = 200;

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => Array.from(w)[0] || '')
    .join('')
    .toUpperCase();

/** One tappable list row: icon, label, optional right-side text, chevron. */
const Row: React.FC<{
  icon: LucideIcon;
  label: string;
  meta?: string;
  onClick: () => void;
  current?: boolean;
  muted?: boolean;
  chevron?: boolean;
}> = ({ icon: Icon, label, meta, onClick, current, muted, chevron = true }) => (
  <li>
    <button
      type="button"
      className={`mm-row${muted ? ' mm-row--muted' : ''}`}
      onClick={onClick}
      aria-current={current ? 'page' : undefined}
    >
      <Icon className="mm-row-icon" strokeWidth={1.8} aria-hidden />
      <span className="mm-row-label">{label}</span>
      {meta && <span className="mm-row-meta">{meta}</span>}
      {chevron && <ChevronRight className="mm-row-chev" strokeWidth={2} aria-hidden />}
    </button>
  </li>
);

export const MobileMoreDrawer: React.FC<MobileMoreDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  setActiveTab,
  lang,
  setLang,
  userProfile,
  onOpenProfile,
  firebaseUser,
  isAdmin,
  userRole,
  onOpenAuth,
  onOpenSubscription,
  onOpenInstallPrompt,
  onOpenBetaFeedback,
  subscription
}) => {
  const tx = L(lang);
  // Stay mounted briefly after isOpen turns false so the sheet can slide away.
  const [mounted, setMounted] = useState(isOpen);
  const [closing, setClosing] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      setClosing(false);
      return;
    }
    if (!mounted) return;
    setClosing(true);
    const id = window.setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, CLOSE_MS);
    return () => window.clearTimeout(id);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus the sheet on open, lock page scroll, trap Tab, close on Escape; restore focus on close.
  useEffect(() => {
    if (!isOpen) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !sheetRef.current) return;
      const items = sheetRef.current.querySelectorAll<HTMLElement>('button:not([disabled])');
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheetRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      const el = returnFocusRef.current;
      // Only hand focus back if nothing else (e.g. a modal we just opened) has taken it.
      if (el && document.contains(el) && (!document.activeElement || document.activeElement === document.body || sheetRef.current?.contains(document.activeElement))) {
        el.focus();
      }
    };
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!mounted) return null;

  const isPro = subscription?.tier === 'pro' || subscription?.tier === 'yearly_pro';
  const isInstalled = isPwaInstalled();
  const showAdmin = isAdmin || (userRole && ['editor', 'admin', 'super_admin'].includes(userRole));

  const go = (tab: string) => {
    setActiveTab(tab);
    onClose();
  };
  const open = (fn?: () => void) => () => {
    onClose();
    fn?.();
  };

  const name = (userProfile.name || '').trim();
  const displayName = name || firebaseUser?.displayName || firebaseUser?.email?.split('@')[0] || tx('Your account', 'तपाईंको खाता');
  const subLine = firebaseUser?.email || userProfile.email || [userProfile.qualificationLevel, userProfile.province].filter(Boolean).join(' · ');

  return (
    <div className={`mm-root${closing ? ' mm-closing' : ''}`}>
      <div className="mm-backdrop" onClick={onClose} aria-hidden />

      <div
        ref={sheetRef}
        className="mm-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={tx('More', 'थप')}
        tabIndex={-1}
      >
        <button type="button" className="mm-handle" onClick={onClose} aria-label={tx('Close menu', 'मेनु बन्द गर्नुहोस्')}>
          <span />
        </button>

        {/* Account */}
        {firebaseUser ? (
          <button type="button" className="mm-account" onClick={open(onOpenProfile)}>
            <span className="mm-avatar" aria-hidden>{initialsOf(displayName) || <UserIcon className="w-5 h-5" />}</span>
            <span className="mm-account-text">
              <span className="mm-account-name">{displayName}</span>
              {subLine && <span className="mm-account-sub">{subLine}</span>}
            </span>
            <span className="mm-account-action mm-account-action--quiet">{tx('Profile', 'प्रोफाइल')}</span>
          </button>
        ) : (
          <button type="button" className="mm-account" onClick={open(onOpenAuth)}>
            <span className="mm-avatar mm-avatar--guest" aria-hidden><UserIcon className="w-5 h-5" strokeWidth={1.8} /></span>
            <span className="mm-account-text">
              <span className="mm-account-name">{tx('Guest', 'अतिथि')}</span>
              <span className="mm-account-sub">{tx('Sign in to save your progress', 'प्रगति सुरक्षित गर्न लगइन गर्नुहोस्')}</span>
            </span>
            <span className="mm-account-action">{tx('Sign in', 'लगइन')}</span>
          </button>
        )}

        {(onOpenSubscription || showAdmin) && (
          <section className="mm-group" aria-label={tx('Account', 'खाता')}>
            <ul className="mm-list">
              {onOpenSubscription && (
                <Row
                  icon={Crown}
                  label={isPro ? tx('Pro membership', 'प्रो सदस्यता') : tx('Upgrade to Pro', 'प्रो लिनुहोस्')}
                  meta={isPro ? tx('Active', 'सक्रिय') : undefined}
                  onClick={open(onOpenSubscription)}
                />
              )}
              {showAdmin && (
                <Row icon={ShieldAlert} label={t('navAdmin', lang)} current={activeTab === 'admin'} onClick={() => go('admin')} />
              )}
            </ul>
          </section>
        )}

        <section className="mm-group">
          <h3 className="mm-group-title">{tx('Settings', 'सेटिङ')}</h3>
          <ul className="mm-list">
            <li>
              <div className="mm-row" style={{ cursor: 'default' }}>
                <Languages className="mm-row-icon" strokeWidth={1.8} aria-hidden />
                <span className="mm-row-label" id="mm-lang-label">{tx('Language', 'भाषा')}</span>
                <span className="mm-seg" role="group" aria-labelledby="mm-lang-label">
                  <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
                  <button type="button" aria-pressed={lang === 'np'} onClick={() => setLang('np')} lang="ne">नेपाली</button>
                </span>
              </div>
            </li>
            {onOpenInstallPrompt && (
              <Row
                icon={Download}
                label={isInstalled ? tx('App settings', 'एप सेटिङ') : tx('Install the app', 'एप इन्स्टल गर्नुहोस्')}
                onClick={open(onOpenInstallPrompt)}
              />
            )}
          </ul>
        </section>

        <section className="mm-group">
          <h3 className="mm-group-title">{tx('Help & about', 'सहयोग र जानकारी')}</h3>
          <ul className="mm-list">
            {onOpenBetaFeedback && (
              <Row icon={MessageSquare} label={tx('Send feedback', 'सुझाव पठाउनुहोस्')} onClick={open(onOpenBetaFeedback)} />
            )}
            <Row icon={Mail} label={tx('Contact us', 'सम्पर्क')} current={activeTab === 'contact'} onClick={() => go('contact')} />
            <Row icon={Info} label={tx('About SarkariSajha', 'हाम्रो बारेमा')} current={activeTab === 'about'} onClick={() => go('about')} />
          </ul>
        </section>

        {firebaseUser && (
          <section className="mm-group">
            <ul className="mm-list">
              <Row
                icon={LogOut}
                label={tx('Sign out or switch account', 'साइन आउट / खाता बदल्नुहोस्')}
                muted
                chevron={false}
                onClick={open(onOpenAuth)}
              />
            </ul>
          </section>
        )}

        <nav className="mm-foot" aria-label={tx('Legal', 'कानुनी')}>
          <button type="button" className="mm-link" onClick={() => go('privacy')}>{tx('Privacy', 'गोपनीयता')}</button>
          <button type="button" className="mm-link" onClick={() => go('terms')}>{tx('Terms', 'सर्तहरू')}</button>
          <button type="button" className="mm-link" onClick={() => go('disclaimer')}>{tx('Disclaimer', 'अस्वीकरण')}</button>
        </nav>
      </div>
    </div>
  );
};
