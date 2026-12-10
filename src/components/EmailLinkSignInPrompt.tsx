import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Mail, X } from 'lucide-react';
import { Language } from '../types';
import {
  clearEmailLinkFromUrl,
  completeEmailLinkSignIn,
  EmailLinkResult,
  isEmailLinkSignIn
} from '../lib/emailLink';

interface EmailLinkSignInPromptProps {
  lang: Language;
}

type View = 'hidden' | 'working' | 'ask' | 'done' | 'error';

const t = (lang: Language, en: string, np: string) => (lang === 'np' ? np : en);

function errorText(lang: Language, result: Extract<EmailLinkResult, { status: 'error' }>): string {
  if (result.reason === 'expired') {
    return t(
      lang,
      'This sign-in link has expired or was already used. Please request a new link.',
      'यो साइन-इन लिङ्कको म्याद सकिएको छ वा पहिले नै प्रयोग भइसकेको छ। कृपया नयाँ लिङ्क माग्नुहोस्।'
    );
  }
  if (result.reason === 'wrong-email') {
    return t(
      lang,
      'That email does not match the one this link was sent to. Please check and try again.',
      'यो इमेल लिङ्क पठाइएको इमेलसँग मेल खाँदैन। कृपया जाँचेर फेरि प्रयास गर्नुहोस्।'
    );
  }
  return t(
    lang,
    'We could not finish signing you in. Please check your connection and try again.',
    'साइन इन पूरा गर्न सकिएन। कृपया इन्टरनेट जडान जाँचेर फेरि प्रयास गर्नुहोस्।'
  );
}

/**
 * Finishes a passwordless (email link) sign-in. If the link was opened on another browser/device,
 * the email is not stored locally, so we ask for it here instead of window.prompt (blocked in some webviews).
 */
export const EmailLinkSignInPrompt: React.FC<EmailLinkSignInPromptProps> = ({ lang }) => {
  const [view, setView] = useState<View>('hidden');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState(false);

  const handleResult = (result: EmailLinkResult) => {
    switch (result.status) {
      case 'not-a-link':
        setView('hidden');
        break;
      case 'needs-email':
        setView('ask');
        break;
      case 'signed-in':
        setView('done');
        window.setTimeout(() => setView('hidden'), 2500);
        break;
      case 'error':
        setError(errorText(lang, result));
        if (result.reason === 'wrong-email') {
          setView('ask');
        } else {
          setFatal(result.reason === 'expired');
          setView('error');
        }
        break;
    }
  };

  useEffect(() => {
    if (!isEmailLinkSignIn()) return;
    setView('working');
    completeEmailLinkSignIn().then(handleResult);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!value || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError(t(lang, 'Please enter a valid email address.', 'कृपया मान्य इमेल ठेगाना लेख्नुहोस्।'));
      return;
    }
    setError(null);
    setView('working');
    handleResult(await completeEmailLinkSignIn(value));
  };

  const dismiss = () => {
    clearEmailLinkFromUrl();
    setView('hidden');
  };

  if (view === 'hidden') return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-ink/30 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="email-link-title"
        className="relative w-full max-w-md bg-white rounded-[2rem] p-6 sm:p-8 space-y-5 shadow-soft ring-1 ring-black/[0.03]"
      >
        {view !== 'working' && (
          <button
            type="button"
            onClick={dismiss}
            aria-label={t(lang, 'Close', 'बन्द गर्नुहोस्')}
            className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-start gap-4">
          <div
            className={`p-3 rounded-2xl shrink-0 ${
              view === 'error' ? 'bg-red-100 text-red-700' : view === 'done' ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'
            }`}
          >
            {view === 'error' ? (
              <AlertTriangle className="w-6 h-6" />
            ) : view === 'done' ? (
              <CheckCircle2 className="w-6 h-6" />
            ) : (
              <Mail className="w-6 h-6" />
            )}
          </div>
          <div className="space-y-1 pr-6">
            <h2 id="email-link-title" className="text-lg font-black text-slate-900 tracking-tight">
              {view === 'done'
                ? t(lang, 'You are signed in', 'तपाईं साइन इन हुनुभयो')
                : view === 'error'
                  ? t(lang, 'Sign-in link problem', 'साइन-इन लिङ्कमा समस्या')
                  : t(lang, 'Finish signing in', 'साइन इन पूरा गर्नुहोस्')}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {view === 'working' &&
                t(lang, 'Signing you in…', 'साइन इन हुँदैछ…')}
              {view === 'ask' &&
                t(
                  lang,
                  'For your security, please confirm the email address this sign-in link was sent to.',
                  'सुरक्षाका लागि, यो साइन-इन लिङ्क पठाइएको इमेल ठेगाना पुष्टि गर्नुहोस्।'
                )}
              {view === 'done' && t(lang, 'Welcome back to SarkariSajha.', 'SarkariSajha मा फेरि स्वागत छ।')}
              {view === 'error' && error}
            </p>
          </div>
        </div>

        {view === 'working' && (
          <div className="flex justify-center py-2">
            <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
          </div>
        )}

        {view === 'ask' && (
          <form onSubmit={submit} className="space-y-3" noValidate>
            {error && (
              <div className="p-3 rounded-2xl text-xs font-medium flex items-center gap-2 bg-red-50 text-red-800">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}
            <label className="flex items-center h-[52px] rounded-2xl border-[1.5px] border-[#e4e7ec] px-3.5 gap-2.5 bg-white focus-within:border-ink transition">
              <Mail className="w-4 h-4 text-[#98a2b3] shrink-0" />
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                autoFocus
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t(lang, 'you@example.com', 'तपाईंको इमेल')}
                aria-label={t(lang, 'Email address', 'इमेल ठेगाना')}
                className="flex-1 min-w-0 bg-transparent text-[15px] text-ink placeholder:text-[#98a2b3] focus:outline-none"
              />
            </label>
            <button
              type="submit"
              className="w-full h-[52px] rounded-full bg-ink text-white text-[15px] font-medium hover:bg-black disabled:opacity-50 transition flex items-center justify-center gap-2"
            >
              {t(lang, 'Confirm and sign in', 'पुष्टि गरी साइन इन गर्नुहोस्')}
            </button>
          </form>
        )}

        {view === 'error' && (
          <div className="flex flex-col sm:flex-row gap-3">
            {!fatal && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setView('ask');
                }}
                className="flex-1 h-[48px] rounded-full bg-ink text-white text-sm font-medium hover:bg-black transition"
              >
                {t(lang, 'Try again', 'फेरि प्रयास गर्नुहोस्')}
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              className="flex-1 h-[48px] rounded-full border-[1.5px] border-[#e4e7ec] text-ink text-sm font-medium hover:bg-slate-50 transition"
            >
              {t(lang, 'Close', 'बन्द गर्नुहोस्')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmailLinkSignInPrompt;
