import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AlertCircle, KeyRound, Loader2, ShieldCheck, Smartphone } from 'lucide-react';
import { Language } from '../types';

/**
 * Admin two-step verification (authenticator app). Shown before the admin panel on every new sign-in.
 * Server side: worker/src/routes/admin-mfa.ts. After a correct code the Worker adds a session-bound
 * claim; we refresh the ID token so both the API and the Firestore rules see it.
 */
interface Status {
  configured: boolean;
  enrolled: boolean;
  verified: boolean;
  until: number | null;
  backupCodesLeft: number;
  lockedUntil: number | null;
}

interface Props {
  user: User;
  lang: Language;
  onExit: () => void;
  children: React.ReactNode;
}

async function api<T>(path: string, body?: unknown): Promise<{ ok: boolean; data: T & { error?: string; code?: string } }> {
  const res = await fetch(path, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return { ok: res.ok, data: await res.json().catch(() => ({} as any)) };
}

const card = 'max-w-md w-full bg-white rounded-2xl overflow-hidden shadow-soft ring-1 ring-black/[0.03] dark:ring-white/10';
const btn = 'w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white font-semibold py-3 text-sm disabled:opacity-60';
const link = 'text-xs font-semibold text-sky-700 underline underline-offset-2';

export const AdminMfaGate: React.FC<Props> = ({ user, lang, onExit, children }) => {
  const tx = (en: string, np: string) => (lang === 'np' ? np : en);
  const [status, setStatus] = useState<Status | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const [useBackup, setUseBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passed, setPassed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const { ok, data } = await api<Status>('/api/auth/admin-mfa/status');
      if (!ok) throw new Error(data.error || 'Could not check two-step verification.');
      setStatus(data);
      setPassed(data.verified);
    } catch (e: any) {
      setLoadError(e?.message || 'Could not check two-step verification.');
    }
  }, []);

  useEffect(() => { load(); }, [load, user.uid]);

  // The pass lasts SESSION_HOURS on the server; ask again once it runs out.
  useEffect(() => {
    if (!passed || !status?.until) return;
    const ms = status.until * 1000 - Date.now();
    if (ms <= 0) return;
    const t = setTimeout(() => { setPassed(false); load(); }, Math.min(ms, 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [passed, status?.until, load]);

  useEffect(() => { inputRef.current?.focus(); }, [setup, useBackup, status?.enrolled]);

  const startSetup = async () => {
    setBusy(true); setError(null);
    try {
      const { ok, data } = await api<{ secret: string; otpauthUrl: string }>('/api/auth/admin-mfa/setup', {});
      if (!ok) throw new Error(data.error || 'Could not start setup.');
      const QR = await import('qrcode');
      const qr = await QR.toDataURL(data.otpauthUrl, { margin: 1, width: 220 });
      setSetup({ secret: data.secret, qr });
    } catch (e: any) {
      setError(e?.message || 'Could not start setup.');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.trim();
    if (!clean) return;
    setBusy(true); setError(null);
    try {
      const enrolling = !status?.enrolled;
      const { ok, data } = await api<{ until: number; backupCodes?: string[]; attemptsLeft?: number }>(
        enrolling ? '/api/auth/admin-mfa/enable' : '/api/auth/admin-mfa/verify',
        { code: clean }
      );
      if (!ok) {
        const left = typeof data.attemptsLeft === 'number' && data.attemptsLeft > 0 ? ` (${data.attemptsLeft} ${tx('tries left', 'प्रयास बाँकी')})` : '';
        throw new Error((data.error || 'That code is not right.') + left);
      }
      await user.getIdToken(true); // pick up the new session claim
      setCode('');
      setStatus((s) => (s ? { ...s, enrolled: true, verified: true, until: data.until } : s));
      if (data.backupCodes?.length) setBackupCodes(data.backupCodes);
      else setPassed(true);
    } catch (err: any) {
      setError(err?.message || 'That code is not right.');
    } finally {
      setBusy(false);
    }
  };

  if (passed && !backupCodes) return <>{children}</>;

  const shell = (title: string, sub: string, body: React.ReactNode) => (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className={card}>
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-sky-900 p-6 text-white flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 mb-3">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black tracking-tight">{title}</h2>
          <p className="text-xs text-sky-100 mt-1">{sub}</p>
        </div>
        <div className="p-6 space-y-4 text-slate-700 text-sm">
          {body}
          {error && (
            <div role="alert" className="p-3 rounded-xl text-xs flex items-center gap-2 bg-rose-50 text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0" /> <span>{error}</span>
            </div>
          )}
          <div className="text-center">
            <button type="button" className={link} onClick={onExit}>{tx('Back to the site', 'साइटमा फर्कनुहोस्')}</button>
          </div>
        </div>
      </div>
    </div>
  );

  const codeForm = (label: string) => (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-xs font-semibold text-slate-600" htmlFor="admin-mfa-code">{label}</label>
      <input
        id="admin-mfa-code"
        ref={inputRef}
        value={code}
        onChange={(e) => setCode(useBackup ? e.target.value : e.target.value.replace(/\D/g, '').slice(0, 6))}
        inputMode={useBackup ? 'text' : 'numeric'}
        autoComplete="one-time-code"
        placeholder={useBackup ? 'xxxx-xxxx' : '123456'}
        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-lg tracking-[0.3em] font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
      />
      <button className={btn} disabled={busy || (!useBackup && code.length !== 6)}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
        {tx('Verify', 'प्रमाणित गर्नुहोस्')}
      </button>
    </form>
  );

  if (loadError) {
    return shell(tx('Two-step verification', 'दुई-चरण प्रमाणीकरण'), user.email || '', (
      <>
        <p>{loadError}</p>
        <button className={btn} onClick={load}>{tx('Try again', 'फेरि प्रयास गर्नुहोस्')}</button>
      </>
    ));
  }

  if (!status) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-500 gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin" /> {tx('Checking two-step verification…', 'जाँच गर्दै…')}
      </div>
    );
  }

  if (!status.configured) {
    return shell(tx('Two-step verification', 'दुई-चरण प्रमाणीकरण'), user.email || '',
      <p>{tx('Two-step verification is not set up on the server yet, so the admin panel is locked.', 'सर्भरमा दुई-चरण प्रमाणीकरण तयार छैन।')}</p>);
  }

  if (backupCodes) {
    return shell(tx('Save your backup codes', 'ब्याकअप कोडहरू सुरक्षित राख्नुहोस्'), tx('Each works once if you lose your phone', 'फोन हराए एक पटक प्रयोग गर्न मिल्छ'), (
      <>
        <ul className="grid grid-cols-2 gap-2 font-mono text-sm bg-slate-50 rounded-xl p-4">
          {backupCodes.map((c) => <li key={c} className="text-center">{c}</li>)}
        </ul>
        <p className="text-xs text-slate-500">{tx('Keep them somewhere safe (a password manager). They will not be shown again.', 'यी फेरि देखाइने छैनन्।')}</p>
        <button className={btn} onClick={() => { navigator.clipboard?.writeText(backupCodes.join('\n')).catch(() => {}); }}>
          {tx('Copy codes', 'कोड कपी गर्नुहोस्')}
        </button>
        <button className={btn} onClick={() => { setBackupCodes(null); setPassed(true); }}>
          {tx('I saved them — open the admin panel', 'सुरक्षित गरें — प्यानल खोल्नुहोस्')}
        </button>
      </>
    ));
  }

  if (!status.enrolled) {
    return shell(tx('Set up two-step verification', 'दुई-चरण प्रमाणीकरण सेटअप'), user.email || '', setup ? (
      <>
        <ol className="list-decimal pl-5 space-y-1 text-xs text-slate-600">
          <li>{tx('Open an authenticator app (Google Authenticator, Microsoft Authenticator, Authy…).', 'Authenticator एप खोल्नुहोस्।')}</li>
          <li>{tx('Scan this QR code, or type the key below.', 'QR स्क्यान गर्नुहोस् वा तलको कुञ्जी टाइप गर्नुहोस्।')}</li>
          <li>{tx('Enter the 6-digit code the app shows.', 'एपले देखाएको ६ अंकको कोड लेख्नुहोस्।')}</li>
        </ol>
        <img src={setup.qr} alt={tx('QR code for your authenticator app', 'Authenticator QR कोड')} className="mx-auto w-48 h-48 rounded-lg ring-1 ring-slate-200" />
        <p className="text-center font-mono text-xs break-all bg-slate-50 rounded-lg p-2 select-all">{setup.secret.match(/.{1,4}/g)?.join(' ')}</p>
        {codeForm(tx('6-digit code', '६ अंकको कोड'))}
      </>
    ) : (
      <>
        <p>{tx('Admin access now needs a second step: a code from an authenticator app on your phone. It takes a minute to set up.', 'एडमिन पहुँचका लागि फोनको Authenticator एपको कोड चाहिन्छ।')}</p>
        <button className={btn} onClick={startSetup} disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
          {tx('Set it up', 'सेटअप गर्नुहोस्')}
        </button>
      </>
    ));
  }

  return shell(tx('Two-step verification', 'दुई-चरण प्रमाणीकरण'), user.email || '', (
    <>
      {status.lockedUntil ? (
        <p className="text-rose-700 text-xs">{tx('Too many wrong codes. Wait a few minutes, then try again.', 'धेरै गलत कोड। केही मिनेट पर्खनुहोस्।')}</p>
      ) : null}
      {codeForm(useBackup ? tx('Backup code', 'ब्याकअप कोड') : tx('Code from your authenticator app', 'Authenticator एपको कोड'))}
      <div className="text-center">
        <button type="button" className={link} onClick={() => { setUseBackup((v) => !v); setCode(''); setError(null); }}>
          {useBackup ? tx('Use the app code instead', 'एपको कोड प्रयोग गर्नुहोस्') : tx('Lost your phone? Use a backup code', 'फोन हरायो? ब्याकअप कोड')}
        </button>
      </div>
      {status.backupCodesLeft <= 2 && (
        <p className="text-[11px] text-amber-700 text-center">{tx(`Only ${status.backupCodesLeft} backup codes left. Ask a super admin to reset two-step verification to get new ones.`, `${status.backupCodesLeft} ब्याकअप कोड बाँकी।`)}</p>
      )}
    </>
  ));
};
