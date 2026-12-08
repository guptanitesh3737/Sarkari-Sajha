import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Language, Theme } from '../types';
import { BrandMark } from './Header';

interface FooterProps {
  lang: Language;
  setLang: (lang: Language) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenInstallPrompt?: () => void;
}

const PORTALS = [
  { label: 'Lok Sewa (PSC)', href: 'https://pps.psc.gov.np' },
  { label: 'TSC', href: 'https://online.tsc.gov.np' },
  { label: 'PSC Gazette', href: 'https://psc.gov.np' },
  { label: 'Nepal Rastra Bank', href: 'https://nrb.org.np' }
];

export const Footer: React.FC<FooterProps> = ({ lang, setLang, setActiveTab, onOpenInstallPrompt }) => {
  const np = lang === 'np';

  const explore = [
    { id: 'vacancies', label: np ? 'विज्ञापन' : 'Vacancies' },
    { id: 'syllabus', label: np ? 'पाठ्यक्रम' : 'Syllabus' },
    { id: 'quizzes', label: np ? 'क्विज' : 'Quiz' },
    { id: 'ai_assistant', label: np ? 'एआई सहायक' : 'AI Assistant' }
  ];

  const info = [
    { id: 'about', label: np ? 'हाम्रो बारेमा' : 'About' },
    { id: 'contact', label: np ? 'सम्पर्क' : 'Contact' },
    { id: 'privacy', label: np ? 'गोपनीयता' : 'Privacy' },
    { id: 'terms', label: np ? 'सर्तहरू' : 'Terms' },
    { id: 'disclaimer', label: np ? 'अस्वीकरण' : 'Disclaimer' }
  ];

  const go = (id: string) => {
    setActiveTab(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const link = 'text-sm text-ink-soft dark:text-slate-400 hover:text-ink dark:hover:text-white transition';
  const heading = 'text-xs font-semibold uppercase tracking-wide text-ink dark:text-slate-200';

  return (
    // Bottom padding on mobile clears the fixed bottom nav (+ safe area, + install banner when shown).
    <footer className="mt-4 border-t border-black/[0.06] dark:border-white/10 bg-white/50 dark:bg-slate-950/40 pb-[calc(6rem_+_env(safe-area-inset-bottom)_+_var(--pwa-banner-space,0px))] lg:pb-[var(--pwa-banner-space,0px)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-8">
          <div className="col-span-2 sm:col-span-1 space-y-3">
            <button onClick={() => go('vacancies')} className="flex items-center gap-2">
              <BrandMark className="w-6 h-6" />
              <span className="font-display text-base font-semibold tracking-tight text-ink dark:text-white">
                {np ? 'सरकारी साझा' : 'SarkariSajha'}
              </span>
            </button>
            <p className="text-xs leading-relaxed text-ink-soft dark:text-slate-400 max-w-xs">
              {np
                ? 'स्वतन्त्र सूचना तथा परीक्षा तयारी प्लेटफर्म, आधिकारिक सरकारी वेबसाइट होइन। आवेदन अघि सम्बन्धित निकायबाट पुष्टि गर्नुहोस्।'
                : 'Independent info & exam-prep platform, not an official government site. Verify with the issuing authority before applying.'}
            </p>
          </div>

          <nav aria-label={np ? 'अन्वेषण' : 'Explore'} className="space-y-3">
            <p className={heading}>{np ? 'अन्वेषण' : 'Explore'}</p>
            <ul className="space-y-2">
              {explore.map((item) => (
                <li key={item.id}>
                  <button onClick={() => go(item.id)} className={link}>
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={np ? 'जानकारी' : 'Information'} className="space-y-3">
            <p className={heading}>{np ? 'जानकारी' : 'Information'}</p>
            <ul className="space-y-2">
              {info.map((item) => (
                <li key={item.id}>
                  <button onClick={() => go(item.id)} className={link}>
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={np ? 'आधिकारिक पोर्टल' : 'Official portals'} className="space-y-3">
            <p className={heading}>{np ? 'आधिकारिक पोर्टल' : 'Official portals'}</p>
            <ul className="space-y-2">
              {PORTALS.map((p) => (
                <li key={p.href}>
                  <a href={p.href} target="_blank" rel="noopener noreferrer" className={`${link} inline-flex items-center gap-1`}>
                    {p.label}
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-50" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 pt-5 border-t border-black/[0.06] dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-soft dark:text-slate-400">
          <span>© {new Date().getFullYear()} SarkariSajha · Kathmandu, Nepal</span>
          <div className="flex items-center gap-4">
            <button onClick={() => setLang(np ? 'en' : 'np')} className="hover:text-ink dark:hover:text-white transition">
              {np ? 'English' : 'नेपाली'}
            </button>
            {onOpenInstallPrompt && (
              <button onClick={onOpenInstallPrompt} className="hover:text-ink dark:hover:text-white transition">
                {np ? 'एप इन्स्टल' : 'Install app'}
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
