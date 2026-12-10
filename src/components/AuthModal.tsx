import React, { useState, useEffect } from 'react';
import { PHONE_AUTH_ENABLED } from '../config/features';
import { X } from 'lucide-react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithCustomToken,
  updateProfile,
  User as FirebaseUser
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { Language } from '../types';
import { EmailCodeStep, EmailCodeResult, OtpApiError, sendEmailOtp } from './EmailCodeStep';
import { sendVerifyEmail } from '../lib/emailLink';
import { EMAIL_REGEX, makeTr, syncUserProfileToFirestore, applyPersistence } from './auth/helpers';
import { field, input, primary, linkBtn } from './auth/styles';
import { usePhoneAuth } from './auth/usePhoneAuth';
import { usePasswordReset, useSignInLink } from './auth/useEmailLinks';
import { emailAuthErrorMessage, googleSignInErrorMessage } from './auth/authErrors';
import { AuthHeader, AuthMessages, authTitle } from './auth/AuthHeader';
import { AccountPanel } from './auth/AccountPanel';
import { AuthMethodTabs, PhoneSignIn } from './auth/PhoneSignIn';
import { EmailAuthForm, EmailMode } from './auth/EmailAuthForm';
import { InboxSentPanel } from './auth/InboxSentPanel';
import { GoogleSignInSection } from './auth/GoogleSignInSection';
import { preloadTurnstile } from '../lib/turnstile';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  currentUser: FirebaseUser | null;
  onAuthSuccess?: (user: FirebaseUser) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  lang,
  currentUser,
  onAuthSuccess
}) => {
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [emailMode, setEmailMode] = useState<EmailMode>('login');

  // Email Auth State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Email code (6-digit fallback) state
  const [codeStep, setCodeStep] = useState<null | { mode: 'login' | 'verify'; email: string; cooldown: number; devCode?: string }>(null);

  // Status & Error handling
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const tr = makeTr(lang);
  const shared = { email, lang, tr, setLoading, setErrorMsg, setSuccessMsg };

  // Forgot Password / Reset (link + "reset sent" panel)
  const { resetSent, setResetSent, resetEmailTarget, resetCooldown, handlePasswordReset } = usePasswordReset(shared);
  // Email sign-in link (primary passwordless option)
  const { linkSent, setLinkSent, linkTarget, linkCooldown, handleSendLink } = useSignInLink(shared);
  // Phone Auth (state, reCAPTCHA and OTP handlers)
  const phone = usePhoneAuth({ lang, setLoading, setErrorMsg, setSuccessMsg, onAuthSuccess, onClose });

  // Load the bot-check script while the visitor types, so sending a link or code is instant.
  useEffect(() => { if (isOpen) preloadTurnstile(); }, [isOpen]);

  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (emailMode !== 'reset') {
      setResetSent(false);
    }
    if (emailMode !== 'login') {
      setLinkSent(false);
      setCodeStep(null);
    }
    if (!isOpen) {
      setEmailMode('login');
      setResetSent(false);
      setLinkSent(false);
      setCodeStep(null);
    }
  }, [authMethod, emailMode, isOpen]);

  if (!isOpen) return null;

  // EMAIL CODE (6-digit OTP) LOGIN
  const handleStartCodeLogin = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg(tr('Please enter a valid email address.', 'कृपया मान्य इमेल हाल्नुहोस्।'));
      return;
    }
    try {
      setLoading(true);
      const r = await sendEmailOtp('login', cleanEmail);
      setCodeStep({ mode: 'login', email: cleanEmail, cooldown: r.resendIn, devCode: r.devCode });
    } catch (err: any) {
      const notConfigured = err instanceof OtpApiError && err.code === 'otp_not_configured';
      setErrorMsg(
        notConfigured
          ? `${err.message} ${tr('Please sign in with your password for now.', 'अहिलेलाई पासवर्डबाट लगइन गर्नुहोस्।')}`
          : err?.message || tr('Could not send the code.', 'कोड पठाउन सकिएन।')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCodeLoginVerified = async (result: EmailCodeResult) => {
    if (!result.customToken) throw new Error(tr('Sign-in failed. Please try again.', 'लगइन असफल भयो। फेरि प्रयास गर्नुहोस्।'));
    await applyPersistence(rememberMe);
    const userCred = await signInWithCustomToken(auth, result.customToken);
    await syncUserProfileToFirestore(userCred.user.uid, {
      email: userCred.user.email || codeStep?.email || null,
      displayName: userCred.user.displayName
    });
    setCodeStep(null);
    setSuccessMsg(tr('Successfully signed in!', 'लगइन सफल भयो!'));
    if (onAuthSuccess) onAuthSuccess(userCred.user);
    setTimeout(() => onClose(), 800);
  };

  const handleCodeVerifyDone = async () => {
    setCodeStep(null);
    setSuccessMsg(tr('Email verified. Welcome!', 'इमेल प्रमाणित भयो। स्वागत छ!'));
    if (onAuthSuccess && auth.currentUser) onAuthSuccess(auth.currentUser);
    setTimeout(() => onClose(), 1500);
  };

  // EMAIL LOGIN / SIGNUP / RESET
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg(lang === 'np' ? 'कृपया मान्य इमेल हाल्नुहोस्।' : 'Please enter a valid email address.');
      return;
    }

    if (emailMode === 'reset') {
      await handlePasswordReset(cleanEmail);
      return;
    }

    try {
      setLoading(true);
      await applyPersistence(rememberMe);
      if (emailMode === 'login') {
        if (!password) {
          setErrorMsg(lang === 'np' ? 'कृपया पासवर्ड हाल्नुहोस्।' : 'Please enter your password.');
          setLoading(false);
          return;
        }
        const userCred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        await syncUserProfileToFirestore(userCred.user.uid, {
          email: userCred.user.email,
          displayName: userCred.user.displayName,
          phoneNumber: userCred.user.phoneNumber
        });
        setSuccessMsg(lang === 'np' ? 'इमेल लगइन सफल भयो!' : 'Successfully signed in!');
        if (onAuthSuccess) onAuthSuccess(userCred.user);
        setTimeout(() => onClose(), 800);
      } else if (emailMode === 'signup') {
        if (!password || password.length < 6) {
          setErrorMsg(lang === 'np' ? 'पासवर्ड कम्तीमा ६ अक्षरको हुनुपर्छ।' : 'Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        const userCred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (fullName.trim()) {
          await updateProfile(userCred.user, { displayName: fullName.trim() });
        }
        await syncUserProfileToFirestore(userCred.user.uid, {
          email: userCred.user.email,
          displayName: fullName.trim() || userCred.user.displayName
        });
        // Verification goes by email link first (sent free by Firebase). Email codes cost credits
        // and are only used when the link cannot be sent.
        let codeSent: { resendIn: number; devCode?: string } | null = null;
        try {
          await sendVerifyEmail(userCred.user);
        } catch (linkErr) {
          console.warn('Verification link failed, trying an email code:', linkErr);
          try {
            const r = await sendEmailOtp('verify');
            if (!r.alreadyVerified) codeSent = r;
          } catch (otpErr) {
            console.error('Email code also unavailable:', otpErr);
          }
        }
        if (onAuthSuccess) onAuthSuccess(userCred.user);
        if (codeSent) {
          setCodeStep({ mode: 'verify', email: cleanEmail, cooldown: codeSent.resendIn, devCode: codeSent.devCode });
        } else {
          setSuccessMsg(
            lang === 'np'
              ? 'नयाँ खाता सिर्जना भयो! पुष्टीकरण लिङ्क तपाईंको इमेलमा पठाइएको छ।'
              : `Account created successfully! A verification email has been sent to ${cleanEmail}. Please check your inbox to verify your account.`
          );
          setTimeout(() => onClose(), 2200);
        }
      }
    } catch (err: any) {
      console.error('Email Auth Error:', err);
      if (err.code === 'auth/email-already-in-use') setEmailMode('login');
      setErrorMsg(emailAuthErrorMessage(err, lang));
    } finally {
      setLoading(false);
    }
  };

  // GOOGLE SIGN-IN
  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      setLoading(true);
      await applyPersistence(rememberMe);
      const userCred = await signInWithPopup(auth, googleProvider);
      if (userCred.user) {
        await syncUserProfileToFirestore(userCred.user.uid, {
          email: userCred.user.email,
          displayName: userCred.user.displayName,
          phoneNumber: userCred.user.phoneNumber
        });
        setSuccessMsg(
          lang === 'np'
            ? `${userCred.user.email || 'गूगल खाता'} बाट लगइन सफल भयो!`
            : `Successfully signed in as ${userCred.user.email || 'Google user'}!`
        );
        if (onAuthSuccess) onAuthSuccess(userCred.user);
        setTimeout(() => onClose(), 800);
      }
    } catch (err: any) {
      setErrorMsg(googleSignInErrorMessage(err, lang));
    } finally {
      setLoading(false);
    }
  };

  // SIGN OUT
  const handleSignOut = async () => {
    try {
      setLoading(true);
      await auth.signOut();
      setPassword('');
      setSuccessMsg(lang === 'np' ? 'साइन आउट गरियो।' : 'Signed out successfully.');
      setTimeout(() => onClose(), 800);
    } catch (err: any) {
      console.error('Sign Out Error:', err);
    } finally {
      setLoading(false);
    }
  };

  // SWITCH ACCOUNT (Sign out & stay open for logging in with another email)
  const handleSwitchAccount = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      await auth.signOut();
      setEmail('');
      setPassword('');
      setAuthMethod('email');
      setEmailMode('login');
      setSuccessMsg(
        lang === 'np'
          ? 'अघिल्लो खाताबाट बाहिरिनुभयो। अब अर्को इमेलबाट लगइन गर्नुहोस्।'
          : 'Signed out. Choose Google or enter another email to sign in.'
      );
    } catch (err: any) {
      console.error('Switch Account Error:', err);
      setErrorMsg(err?.message || 'Could not switch account.');
    } finally {
      setLoading(false);
    }
  };

  const goToEmailMode = (mode: EmailMode) => {
    setEmailMode(mode);
    if (mode !== 'signup') setResetSent(false);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/30 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <div id="recaptcha-container"></div>

      <div className="relative w-full max-w-[440px] max-h-[92vh] overflow-y-auto bg-white rounded-[32px] px-7 py-8 shadow-[0_1px_2px_rgb(11_18_32/0.04),0_24px_48px_-20px_rgb(11_18_32/0.2)] flex flex-col gap-[18px]">
        <button
          type="button"
          onClick={onClose}
          aria-label={tr('Close', 'बन्द गर्नुहोस्')}
          className="absolute top-4 right-4 w-9 h-9 inline-flex items-center justify-center rounded-full bg-sky-50 text-ink hover:bg-sky-100 transition"
        >
          <X className="w-4 h-4" />
        </button>

        <AuthHeader title={authTitle(tr, { codeStepMode: codeStep?.mode, signedIn: !!currentUser, authMethod, emailMode })} signedIn={!!currentUser} tr={tr} />
        <AuthMessages errorMsg={errorMsg} successMsg={successMsg} />

        {currentUser && !(codeStep && codeStep.mode === 'verify') ? (
          <AccountPanel
            currentUser={currentUser}
            tr={tr}
            loading={loading}
            setLoading={setLoading}
            setErrorMsg={setErrorMsg}
            setSuccessMsg={setSuccessMsg}
            onSwitchAccount={handleSwitchAccount}
            onSignOut={handleSignOut}
          />
        ) : (
          <>
            {/* Mobile / Email segmented control (phone sign-in is off for Phase 1) */}
            {PHONE_AUTH_ENABLED && (
              <AuthMethodTabs
                authMethod={authMethod}
                tr={tr}
                onSelect={(id) => {
                  setAuthMethod(id);
                  setErrorMsg(null);
                }}
              />
            )}

            {PHONE_AUTH_ENABLED && authMethod === 'phone' && <PhoneSignIn phone={phone} loading={loading} tr={tr} />}

            {authMethod === 'email' &&
              (codeStep ? (
                <EmailCodeStep
                  key={`${codeStep.mode}-${codeStep.email}`}
                  mode={codeStep.mode}
                  email={codeStep.email}
                  lang={lang}
                  initialCooldown={codeStep.cooldown}
                  devCode={codeStep.devCode}
                  onVerified={codeStep.mode === 'login' ? handleCodeLoginVerified : handleCodeVerifyDone}
                  onBack={() => {
                    if (codeStep.mode === 'verify') {
                      onClose();
                    }
                    setCodeStep(null);
                  }}
                  backLabel={codeStep.mode === 'verify' ? tr('Skip for now', 'अहिलेलाई छोड्नुहोस्') : tr('Back to password sign in', 'पासवर्ड लगइनमा फर्कनुहोस्')}
                  altAction={
                    codeStep.mode === 'verify' && auth.currentUser
                      ? {
                          label: tr('Send a verification link instead', 'बरु पुष्टीकरण लिङ्क पठाउनुहोस्'),
                          onClick: async () => {
                            try {
                              await sendVerifyEmail(auth.currentUser!);
                              setCodeStep(null);
                              setSuccessMsg(tr(`Verification email sent to ${codeStep.email}.`, `इमेल पुष्टीकरण लिङ्क ${codeStep.email} मा पठाइयो।`));
                              setTimeout(() => onClose(), 2200);
                            } catch (err: any) {
                              setErrorMsg(err?.message || 'Failed to send verification email.');
                            }
                          }
                        }
                      : undefined
                  }
                  classes={{ field, input, primary, linkBtn }}
                />
              ) : emailMode === 'login' && linkSent ? (
                <InboxSentPanel
                  tr={tr}
                  message={tr(
                    `We sent a sign-in link to ${linkTarget}. Open it on this device. Check Spam too.`,
                    `हामीले ${linkTarget} मा लगइन लिङ्क पठायौं। यही उपकरणमा खोल्नुहोस्। स्प्याम पनि जाँच्नुहोस्।`
                  )}
                  loading={loading}
                  cooldown={linkCooldown}
                  onResend={() => handleSendLink(linkTarget)}
                  onBack={() => { setLinkSent(false); setErrorMsg(null); }}
                />
              ) : emailMode === 'reset' && resetSent ? (
                <InboxSentPanel
                  tr={tr}
                  message={tr(
                    `We sent a reset link to ${resetEmailTarget}. Check Spam too, then come back to sign in.`,
                    `हामीले ${resetEmailTarget} मा रिसेट लिङ्क पठायौं। स्प्याम पनि जाँच्नुहोस्।`
                  )}
                  loading={loading}
                  cooldown={resetCooldown}
                  onResend={() => handlePasswordReset(resetEmailTarget)}
                  onBack={() => goToEmailMode('login')}
                />
              ) : (
                <EmailAuthForm
                  emailMode={emailMode}
                  tr={tr}
                  loading={loading}
                  fullName={fullName}
                  setFullName={setFullName}
                  email={email}
                  setEmail={setEmail}
                  password={password}
                  setPassword={setPassword}
                  rememberMe={rememberMe}
                  setRememberMe={setRememberMe}
                  onSubmit={handleEmailAuth}
                  onForgot={() => goToEmailMode('reset')}
                  onSendLink={() => handleSendLink()}
                  onStartCodeLogin={handleStartCodeLogin}
                  onCreateAccount={() => goToEmailMode('signup')}
                  onBackToLogin={() => goToEmailMode('login')}
                />
              ))}

            {!codeStep && <GoogleSignInSection tr={tr} loading={loading} onClick={handleGoogleSignIn} />}

            <p className="text-[11.5px] text-[#667085] text-center leading-normal">
              {tr(
                'By continuing you agree to our Terms and Privacy Policy. SarkariSajha is not a government website.',
                'अगाडि बढेर तपाईं हाम्रा सर्त र गोपनीयता नीतिमा सहमत हुनुहुन्छ। सरकारी साझा सरकारी वेबसाइट होइन।'
              )}
            </p>
          </>
        )}
      </div>
    </div>
  );
};
