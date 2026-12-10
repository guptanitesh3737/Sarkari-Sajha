import React, { useState, useEffect, useRef } from 'react';
import { RecaptchaVerifier, signInWithPhoneNumber, ConfirmationResult, User as FirebaseUser } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { Language } from '../../types';
import { useCountdown } from './useCountdown';
import { syncUserProfileToFirestore } from './helpers';
import { phoneSendErrorMessage } from './authErrors';

interface UsePhoneAuthArgs {
  lang: Language;
  setLoading: (v: boolean) => void;
  setErrorMsg: (v: string | null) => void;
  setSuccessMsg: (v: string | null) => void;
  onAuthSuccess?: (user: FirebaseUser) => void;
  onClose: () => void;
}

/** Phone (SMS OTP) sign-in state and handlers. Lives for the life of the modal, like the rest of its state. */
export const usePhoneAuth = ({ lang, setLoading, setErrorMsg, setSuccessMsg, onAuthSuccess, onClose }: UsePhoneAuthArgs) => {
  const [countryCode, setCountryCode] = useState('+977');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [otpStep, setOtpStep] = useState<'phone' | 'code'>('phone');
  const [resendTimer, setResendTimer] = useCountdown();

  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  // Clean up reCAPTCHA on unmount
  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch (e) {
          // ignore
        }
      }
    };
  }, []);

  const initRecaptcha = () => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch (e) {
        // ignore
      }
      recaptchaVerifierRef.current = null;
    }
    const container = document.getElementById('recaptcha-container');
    if (container) {
      container.innerHTML = '';
    }
    recaptchaVerifierRef.current = new RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible',
      callback: () => {
        // reCAPTCHA solved
      },
      'expired-callback': () => {
        setErrorMsg(lang === 'np' ? 'reCAPTCHA म्याद सकियो। पुन: प्रयास गर्नुहोस्।' : 'reCAPTCHA expired. Please try again.');
      }
    });
    return recaptchaVerifierRef.current;
  };

  // SEND OTP
  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanPhone = phoneNumber.trim().replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 8) {
      setErrorMsg(
        lang === 'np'
          ? 'कृपया मान्य मोबाइल नम्बर प्रविष्ट गर्नुहोस्।'
          : 'Please enter a valid phone number.'
      );
      return;
    }

    const fullPhone = `${countryCode}${cleanPhone}`;

    try {
      setLoading(true);
      const appVerifier = initRecaptcha();
      const confirmation = await signInWithPhoneNumber(auth, fullPhone, appVerifier);
      setConfirmationResult(confirmation);
      setOtpStep('code');
      setResendTimer(60);
      setSuccessMsg(
        lang === 'np'
          ? `ओटीपी कोड ${fullPhone} मा पठाइयो।`
          : `OTP code sent to ${fullPhone}.`
      );
    } catch (err: any) {
      console.error('Phone Auth Error:', err);
      setErrorMsg(phoneSendErrorMessage(err, lang));
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
          recaptchaVerifierRef.current = null;
        } catch (e) {}
      }
    } finally {
      setLoading(false);
    }
  };

  // VERIFY OTP
  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!verificationCode || verificationCode.length < 6) {
      setErrorMsg(lang === 'np' ? 'कृपया ६-अङ्कको ओटीपी कोड हाल्नुहोस्।' : 'Please enter 6-digit OTP code.');
      return;
    }

    if (!confirmationResult) {
      setErrorMsg(lang === 'np' ? 'पुन: ओटीपी कोड पठाउनुहोस्।' : 'Please request a new OTP code.');
      return;
    }

    try {
      setLoading(true);
      const userCredential = await confirmationResult.confirm(verificationCode);
      if (userCredential.user) {
        await syncUserProfileToFirestore(userCredential.user.uid, {
          email: userCredential.user.email,
          displayName: userCredential.user.displayName,
          phoneNumber: userCredential.user.phoneNumber
        });
        setSuccessMsg(
          lang === 'np' ? 'मोबाइल नम्बरबाट सफलतापुर्वक लगइन भयो!' : 'Successfully signed in with Phone Number!'
        );
        if (onAuthSuccess) onAuthSuccess(userCredential.user);
        setTimeout(() => onClose(), 1000);
      }
    } catch (err: any) {
      console.error('Verify OTP Error:', err);
      setErrorMsg(
        lang === 'np'
          ? 'गलत ओटीपी कोड। कृपया पुन: जाँच गर्नुहोस्।'
          : 'Invalid OTP code. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return {
    countryCode,
    setCountryCode,
    phoneNumber,
    setPhoneNumber,
    verificationCode,
    setVerificationCode,
    otpStep,
    setOtpStep,
    resendTimer,
    handleSendOTP,
    handleVerifyOTP
  };
};

export type PhoneAuth = ReturnType<typeof usePhoneAuth>;
