import React from 'react';
import { RefreshCw } from 'lucide-react';
import { Tr } from './helpers';
import { field, input, primary, linkBtn } from './styles';

export type EmailMode = 'login' | 'signup' | 'reset';

interface EmailAuthFormProps {
  emailMode: EmailMode;
  tr: Tr;
  loading: boolean;
  fullName: string;
  setFullName: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  rememberMe: boolean;
  setRememberMe: (v: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
  /** "Forgot?" link: switch to reset mode. */
  onForgot: () => void;
  /** Primary passwordless option: email a sign-in link. */
  onSendLink: () => void;
  /** Secondary fallback: "Link not working? Get a 6-digit code". */
  onStartCodeLogin: () => void;
  onCreateAccount: () => void;
  onBackToLogin: () => void;
}

/** Email/password form for login, signup and password-reset modes. */
export const EmailAuthForm: React.FC<EmailAuthFormProps> = ({
  emailMode,
  tr,
  loading,
  fullName,
  setFullName,
  email,
  setEmail,
  password,
  setPassword,
  rememberMe,
  setRememberMe,
  onSubmit,
  onForgot,
  onSendLink,
  onStartCodeLogin,
  onCreateAccount,
  onBackToLogin
}) => (
  <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
    {emailMode === 'signup' && (
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-ink">{tr('Full name', 'पूरा नाम')}</span>
        <div className={field}>
          <input type="text" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ramesh Sharma" className={input} />
        </div>
      </label>
    )}
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-ink">{tr('Email address', 'इमेल ठेगाना')}</span>
      <div className={field}>
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
          autoFocus={emailMode === 'reset'}
          className={input}
        />
      </div>
    </label>
    {emailMode !== 'reset' && (
      <label className="flex flex-col gap-1.5">
        <span className="flex items-center justify-between text-[13px] font-medium text-ink">
          {tr('Password', 'पासवर्ड')}
          {emailMode === 'login' && (
            <button type="button" onClick={onForgot} className={linkBtn}>
              {tr('Forgot?', 'बिर्सनुभयो?')}
            </button>
          )}
        </span>
        <div className={field}>
          <input
            type="password"
            autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            className={input}
          />
        </div>
      </label>
    )}
    {emailMode === 'login' && (
      <label className="flex items-center gap-2 text-[13px] text-ink-soft cursor-pointer select-none">
        <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="w-4 h-4 rounded-md accent-[#0b1220]" />
        {tr('Keep me signed in', 'लगइन राखिराख्नुहोस्')}
      </label>
    )}
    <button type="submit" disabled={loading} className={`${primary} mt-1`}>
      {loading ? (
        <RefreshCw className="w-4 h-4 animate-spin" />
      ) : emailMode === 'login' ? (
        tr('Continue', 'अगाडि बढ्नुहोस्')
      ) : emailMode === 'signup' ? (
        tr('Create account', 'खाता सिर्जना गर्नुहोस्')
      ) : (
        tr('Send reset link', 'रिसेट लिङ्क पठाउनुहोस्')
      )}
    </button>
    {emailMode === 'login' && (
      <div className="flex flex-col items-center gap-1.5">
        <button type="button" onClick={onSendLink} disabled={loading} className={linkBtn}>
          {tr('Email me a sign-in link', 'मलाई लगइन लिङ्क इमेल गर्नुहोस्')}
        </button>
        <button type="button" onClick={onStartCodeLogin} disabled={loading} className="text-[12px] text-ink-soft underline underline-offset-2 hover:text-ink">
          {tr('Link not working? Get a 6-digit code', 'लिङ्क आएन? ६ अङ्कको कोड लिनुहोस्')}
        </button>
      </div>
    )}
    <p className="text-center text-[13px] text-ink-soft">
      {emailMode === 'login' ? (
        <>
          {tr('New here?', 'नयाँ हुनुहुन्छ?')}{' '}
          <button type="button" onClick={onCreateAccount} className={linkBtn}>
            {tr('Create an account', 'खाता खोल्नुहोस्')}
          </button>
        </>
      ) : (
        <button type="button" onClick={onBackToLogin} className={linkBtn}>
          {tr('Back to sign in', 'लगइनमा फर्कनुहोस्')}
        </button>
      )}
    </p>
  </form>
);
