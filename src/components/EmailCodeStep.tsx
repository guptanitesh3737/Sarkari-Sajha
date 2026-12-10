import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { Language } from '../types';
import { auth } from '../lib/firebase';
import { getTurnstileToken } from '../lib/turnstile';

export interface EmailCodeResult {
  customToken?: string;
  isNewUser?: boolean;
}

export class OtpApiError extends Error {
  status: number;
  code?: string;
  retryAfter?: number;
  constructor(message: string, status: number, code?: string, retryAfter?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export interface SendOtpResult {
  resendIn: number;
  devCode?: string;
  alreadyVerified?: boolean;
}

/** Calls the Worker to email a 6-digit code. Throws OtpApiError on failure. */
export async function sendEmailOtp(purpose: 'login' | 'verify', email?: string): Promise<SendOtpResult> {
  let turnstileToken: string | undefined;
  if (purpose === 'login') {
    try { turnstileToken = await getTurnstileToken(); } catch (err) {
      throw new OtpApiError((err as Error).message, 0, 'turnstile_unavailable');
    }
  }
  const res = await fetch('/api/auth/email-otp/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(purpose === 'login' ? { purpose, email, turnstileToken } : { purpose })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new OtpApiError(data.error || 'Could not send the code.', res.status, data.code, data.retryAfter);
  }
  return { resendIn: data.resendIn || 60, devCode: data.devCode, alreadyVerified: !!data.alreadyVerified };
}

interface EmailCodeStepProps {
  mode: 'login' | 'verify';
  email: string;
  lang: Language;
  initialCooldown?: number;
  devCode?: string;
  /** Login: called with the custom token. Verify: called after the user has been reloaded. */
  onVerified: (result: EmailCodeResult) => void | Promise<void>;
  onBack: () => void;
  backLabel?: string;
  /** Optional extra link (e.g. "Send a verification link instead"). */
  altAction?: { label: string; onClick: () => void | Promise<void> };
  classes: { field: string; input: string; primary: string; linkBtn: string };
}

export const EmailCodeStep: React.FC<EmailCodeStepProps> = ({
  mode,
  email,
  lang,
  initialCooldown = 60,
  devCode: initialDevCode,
  onVerified,
  onBack,
  backLabel,
  altAction,
  classes
}) => {
  const tr = (en: string, np: string) => (lang === 'np' ? np : en);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [devCode, setDevCode] = useState(initialDevCode);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const verify = async (value: string) => {
    if (submitting.current) return;
    if (!/^\d{6}$/.test(value)) {
      setError(tr('Please enter the 6-digit code.', 'कृपया ६ अङ्कको कोड हाल्नुहोस्।'));
      return;
    }
    submitting.current = true;
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/email-otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'login' ? { purpose: 'login', email, code: value } : { purpose: 'verify', code: value })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        let msg = data.error || tr('Could not verify the code.', 'कोड पुष्टि गर्न सकिएन।');
        if (typeof data.attemptsLeft === 'number') {
          msg += ` ${tr(`Attempts left: ${data.attemptsLeft}.`, `बाँकी प्रयास: ${data.attemptsLeft}।`)}`;
        }
        setError(msg);
        setCode('');
        return;
      }
      if (mode === 'verify' && auth.currentUser) {
        await auth.currentUser.reload();
        await auth.currentUser.getIdToken(true);
      }
      await onVerified({ customToken: data.customToken, isNewUser: data.isNewUser });
    } catch (err: any) {
      console.error('Email code verify error:', err);
      setError(err?.message || tr('Something went wrong. Please try again.', 'केही गडबड भयो। फेरि प्रयास गर्नुहोस्।'));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const resend = async () => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const r = await sendEmailOtp(mode, email);
      setCooldown(r.resendIn);
      setDevCode(r.devCode);
      setInfo(tr(`A new code was sent to ${email}.`, `${email} मा नयाँ कोड पठाइयो।`));
    } catch (err: any) {
      if (err instanceof OtpApiError && err.retryAfter) setCooldown(err.retryAfter);
      setError(err?.message || tr('Could not send the code.', 'कोड पठाउन सकिएन।'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        verify(code);
      }}
      className="flex flex-col gap-3.5"
    >
      <div className="p-4 bg-sky-50 rounded-2xl text-[13px] text-ink-soft leading-relaxed">
        <div className="font-semibold text-ink mb-0.5">{tr('Check your email', 'इमेल जाँच्नुहोस्')}</div>
        {tr(`We sent a 6-digit code to ${email}. It expires in 10 minutes.`, `हामीले ${email} मा ६ अङ्कको कोड पठायौं। १० मिनेटमा म्याद सकिन्छ।`)}
        {devCode && <div className="mt-1 font-mono text-xs text-[#667085]">Dev code: {devCode}</div>}
      </div>

      {error && (
        <div role="alert" className="p-3 bg-[#fff1f2] text-[#be123c] rounded-2xl text-[13px] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {info && (
        <div role="status" className="p-3 bg-[#ecfdf5] text-[#047857] rounded-2xl text-[13px] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{info}</span>
        </div>
      )}

      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-ink">{tr('6-digit code', '६ अङ्कको कोड')}</span>
        <div className={classes.field}>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            value={code}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '').slice(0, 6);
              setCode(v);
              if (v.length === 6) verify(v);
            }}
            placeholder="••••••"
            className={`${classes.input} text-center tracking-[0.5em] font-semibold`}
          />
        </div>
      </label>

      <button type="submit" disabled={loading || code.length !== 6} className={classes.primary}>
        {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : tr('Verify', 'पुष्टि गर्नुहोस्')}
      </button>

      <div className="flex items-center justify-between text-[13px] text-ink-soft">
        {cooldown > 0 ? (
          <span>{tr(`Resend code in ${cooldown}s`, `${cooldown}s पछि कोड पुनः पठाउनुहोस्`)}</span>
        ) : (
          <button type="button" onClick={resend} disabled={loading} className={classes.linkBtn}>
            {tr('Resend code', 'कोड पुनः पठाउनुहोस्')}
          </button>
        )}
        <button type="button" onClick={onBack} className={classes.linkBtn}>
          {backLabel || tr('Use a different email', 'अर्को इमेल प्रयोग गर्नुहोस्')}
        </button>
      </div>

      {altAction && (
        <div className="text-center">
          <button type="button" onClick={altAction.onClick} disabled={loading} className={classes.linkBtn}>
            {altAction.label}
          </button>
        </div>
      )}
    </form>
  );
};
