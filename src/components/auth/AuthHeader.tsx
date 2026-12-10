import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { Character } from '../characters/Character';
import { BrandMark } from '../Header';
import { Tr } from './helpers';

/** Heading text for the modal's current step. */
export const authTitle = (
  tr: Tr,
  s: { codeStepMode?: 'login' | 'verify'; signedIn: boolean; authMethod: 'email' | 'phone'; emailMode: 'login' | 'signup' | 'reset' }
): string =>
  s.codeStepMode === 'verify'
    ? tr('Verify your email', 'इमेल प्रमाणित गर्नुहोस्')
    : s.signedIn
    ? tr('Your account', 'तपाईंको खाता')
    : s.emailMode === 'signup' && s.authMethod === 'email'
      ? tr('Create your account', 'खाता खोल्नुहोस्')
      : s.emailMode === 'reset' && s.authMethod === 'email'
        ? tr('Reset your password', 'पासवर्ड रिसेट')
        : tr('Sign in to SarkariSajha', 'सरकारी साझामा लगइन');

/** Mascot, title and subtitle at the top of the sign-in modal. */
export const AuthHeader: React.FC<{ title: string; signedIn: boolean; tr: Tr }> = ({ title, signedIn, tr }) => (
  <div className="flex flex-col items-center gap-2.5 text-center">
    <div className="relative">
      <Character pose="wave" size={104} className="ss-ch-pop" />
      <span className="absolute -right-2 bottom-0 w-8 h-8 rounded-full bg-white shadow-[0_4px_12px_-4px_rgb(11_18_32/0.25)] inline-flex items-center justify-center">
        <BrandMark className="w-5 h-5" alwaysBrand />
      </span>
    </div>
    <h1 id="auth-title" className="font-display text-[28px] font-semibold tracking-[-0.02em] text-ink leading-tight">
      {title}
    </h1>
    <p className="text-sm text-ink-soft leading-normal">
      {signedIn
        ? tr('You’re signed in securely.', 'तपाईं सुरक्षित रूपमा लगइन हुनुहुन्छ।')
        : tr('Save vacancies, track applications and get deadline alerts.', 'विज्ञापन सुरक्षित गर्नुहोस्, आवेदन ट्र्याक गर्नुहोस् र म्याद सूचना पाउनुहोस्।')}
    </p>
  </div>
);

/** Error / success banners. */
export const AuthMessages: React.FC<{ errorMsg: string | null; successMsg: string | null }> = ({ errorMsg, successMsg }) => (
  <>
    {errorMsg && (
      <div role="alert" className="p-3 bg-[#fff1f2] text-[#be123c] rounded-2xl text-[13px] flex items-start gap-2">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{errorMsg}</span>
      </div>
    )}
    {successMsg && (
      <div role="status" className="p-3 bg-[#ecfdf5] text-[#047857] rounded-2xl text-[13px] flex items-start gap-2">
        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{successMsg}</span>
      </div>
    )}
  </>
);
