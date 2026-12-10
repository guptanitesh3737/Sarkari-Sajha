import { useState } from 'react';
import { Language } from '../../types';
import { sendLoginLink, sendResetEmail } from '../../lib/emailLink';
import { useCountdown } from './useCountdown';
import { EMAIL_REGEX, Tr } from './helpers';
import { emailLinkErrorMessage, passwordResetErrorMessage } from './authErrors';

interface EmailLinkArgs {
  email: string;
  lang: Language;
  tr: Tr;
  setLoading: (v: boolean) => void;
  setErrorMsg: (v: string | null) => void;
  setSuccessMsg: (v: string | null) => void;
}

/** Forgot password: sends the reset link and tracks the "reset sent" panel + resend cooldown. */
export const usePasswordReset = ({ email, lang, setLoading, setErrorMsg, setSuccessMsg }: EmailLinkArgs) => {
  const [resetSent, setResetSent] = useState(false);
  const [resetEmailTarget, setResetEmailTarget] = useState('');
  const [resetCooldown, setResetCooldown] = useCountdown();

  const handlePasswordReset = async (targetEmail?: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = (targetEmail ?? email).trim();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg(
        lang === 'np'
          ? 'कृपया पासवर्ड रिसेट गर्न मान्य इमेल ठेगाना प्रविष्ट गर्नुहोस्।'
          : 'Please enter a valid registered email address to reset your password.'
      );
      return;
    }

    try {
      setLoading(true);
      await sendResetEmail(cleanEmail);
      setResetEmailTarget(cleanEmail);
      setResetSent(true);
      setResetCooldown(60);
      setSuccessMsg(
        lang === 'np'
          ? `यदि ${cleanEmail} मा खाता दर्ता छ भने पासवर्ड रिसेट लिङ्क पठाइएको छ। कृपया इनबक्स र स्प्याम फोल्डर जाँच गर्नुहोस्।`
          : `If an account exists for ${cleanEmail}, a password reset link has been sent. Please check your inbox and spam folder.`
      );
    } catch (err: any) {
      console.error('Password Reset Error:', err);
      setErrorMsg(passwordResetErrorMessage(err, lang, cleanEmail));
    } finally {
      setLoading(false);
    }
  };

  return { resetSent, setResetSent, resetEmailTarget, resetCooldown, handlePasswordReset };
};

/** Passwordless sign-in link (the primary option): sends the link and tracks the "link sent" panel + resend cooldown. */
export const useSignInLink = ({ email, tr, setLoading, setErrorMsg, setSuccessMsg }: EmailLinkArgs) => {
  const [linkSent, setLinkSent] = useState(false);
  const [linkTarget, setLinkTarget] = useState('');
  const [linkCooldown, setLinkCooldown] = useCountdown();

  const handleSendLink = async (target?: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const cleanEmail = (target ?? email).trim();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg(tr('Please enter a valid email address.', 'कृपया मान्य इमेल हाल्नुहोस्।'));
      return;
    }
    try {
      setLoading(true);
      await sendLoginLink(cleanEmail);
      setLinkTarget(cleanEmail);
      setLinkSent(true);
      setLinkCooldown(60);
    } catch (err: any) {
      console.error('Email link error:', err);
      setErrorMsg(emailLinkErrorMessage(err, tr));
    } finally {
      setLoading(false);
    }
  };

  return { linkSent, setLinkSent, linkTarget, linkCooldown, handleSendLink };
};
