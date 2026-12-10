// Friendly, bilingual messages for Firebase Auth errors shown in the sign-in modal.
import { Language } from '../../types';
import { Tr } from './helpers';

export const phoneSendErrorMessage = (err: any, lang: Language): string => {
  let msg = err.message || 'Failed to send OTP code.';
  if (err.code === 'auth/operation-not-allowed') {
    msg = lang === 'np'
      ? 'फायरबेस कन्सोलमा मोबाइल प्रमाणीकरण (Phone Auth) असक्षम छ। कृपया "Email Login" वा "Continue with Google" प्रयोग गर्नुहोस्।'
      : 'Phone authentication is not enabled in Firebase Console. Please use "Email Login" or "Continue with Google".';
  } else if (err.code === 'auth/invalid-phone-number') {
    msg = lang === 'np' ? 'अमान्य फोन नम्बर!' : 'Invalid phone number format.';
  } else if (err.code === 'auth/too-many-requests') {
    msg = lang === 'np' ? 'धेरै प्रयासहरू। पछि प्रयास गर्नुहोस्।' : 'Too many requests. Please try again later.';
  }
  return msg;
};

export const passwordResetErrorMessage = (err: any, lang: Language, cleanEmail: string): string => {
  let msg = err.message || 'Failed to send password reset email.';
  if (err.code === 'auth/user-not-found') {
    msg =
      lang === 'np'
        ? `यो इमेल (${cleanEmail}) सँग सम्बन्धित कुनै दर्ता भएको खाता भेटिएन।`
        : `No registered account found with email address ${cleanEmail}.`;
  } else if (err.code === 'auth/invalid-email' || err.code === 'auth/missing-email') {
    msg =
      lang === 'np'
        ? 'कृपया मान्य इमेल ठेगाना प्रविष्ट गर्नुहोस्।'
        : 'Please enter a valid email address.';
  } else if (err.code === 'auth/too-many-requests') {
    msg =
      lang === 'np'
        ? 'धेरै पटक पासवर्ड रिसेट अनुरोध गरियो। कृपया केही समयपछि पुन: प्रयास गर्नुहोस्।'
        : 'Too many password reset requests. Please wait a few minutes and try again.';
  } else if (err.code === 'auth/operation-not-allowed') {
    msg =
      lang === 'np'
        ? 'फायरबेस कन्सोलमा इमेल/पासवर्ड सेवा असक्षम छ। यदि तपाईंले गूगल खाताबाट लगइन गर्नुभएको थियो भने तलको "Continue with Google" प्रयोग गर्नुहोस्।'
        : 'Email/Password sign-in is disabled in Firebase Console. If you signed up with Google, use "Continue with Google" below.';
  } else if (err.code === 'auth/network-request-failed') {
    msg =
      lang === 'np'
        ? 'नेटवर्क जडान समस्या देखियो। कृपया इन्टरनेट जाँच गर्नुहोस्।'
        : 'Network error. Please check your internet connection and try again.';
  }
  return msg;
};

export const emailLinkErrorMessage = (err: any, tr: Tr): string => {
  let msg = err?.message || 'Could not send the sign-in link.';
  if (err?.code === 'auth/operation-not-allowed') {
    msg = tr('Email link sign-in is not enabled yet.', 'इमेल लिङ्क लगइन अहिले सक्रिय छैन।');
  } else if (err?.code === 'auth/too-many-requests') {
    msg = tr('Too many requests. Please try again later.', 'धेरै अनुरोध भए। पछि प्रयास गर्नुहोस्।');
  } else if (err?.code === 'auth/invalid-email') {
    msg = tr('Please enter a valid email address.', 'कृपया मान्य इमेल हाल्नुहोस्।');
  }
  return msg;
};

/** Email/password login & signup errors. (The caller also switches to login mode on auth/email-already-in-use.) */
export const emailAuthErrorMessage = (err: any, lang: Language): string => {
  let msg = err.message || 'Authentication failed.';
  if (err.code === 'auth/operation-not-allowed') {
    msg = lang === 'np'
      ? 'फायरबेस कन्सोलमा इमेल/पासवर्ड लगइन हाल असक्षम छ। कृपया तलको "Sign in with Google" प्रयोग गर्नुहोस् वा Firebase Console > Authentication > Sign-in method मा "Email/Password" अन गर्नुहोस्।'
      : 'Email/Password sign-in is not yet enabled in Firebase Console. You can sign in immediately with any email using "Sign in with Google" below, or enable Email/Password in Firebase Console > Authentication > Sign-in method.';
  } else if (err.code === 'auth/user-not-found') {
    msg =
      lang === 'np'
        ? 'यो इमेलमा खाता भेटिएन। कृपया "Create new account" वा "Sign in with Google" प्रयोग गर्नुहोस्।'
        : 'No password account found for this email. Click "Create new account" or use "Sign in with Google".';
  } else if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
    msg = lang === 'np'
      ? 'गलत इमेल/पासवर्ड, वा यो इमेल गूगल खाताबाट मात्र दर्ता गरिएको छ। पासवर्ड रिसेट वा "Sign in with Google" प्रयास गर्नुहोस्।'
      : 'Invalid email or password. If you forgot your password, use "Forgot password?" below or try "Continue with Google".';
  } else if (err.code === 'auth/email-already-in-use') {
    msg = lang === 'np'
      ? 'यो इमेल पहिले नै दर्ता भइसकेको छ। लगइन मोडमा परिवर्तन गरियो, कृपया पासवर्ड हाल्नुहोस्।'
      : 'An account already exists with this email address. Switched to Login mode — please enter your password.';
  } else if (err.code === 'auth/invalid-email') {
    msg = lang === 'np' ? 'कृपया मान्य इमेल ठेगाना प्रविष्ट गर्नुहोस्।' : 'Please enter a valid email address.';
  } else if (err.code === 'auth/weak-password') {
    msg = lang === 'np' ? 'पासवर्ड कम्तीमा ६ अक्षरको बलियो हुनुपर्छ।' : 'Password is too weak. Please use at least 6 characters.';
  } else if (err.code === 'auth/user-disabled') {
    msg = lang === 'np' ? 'यो खाता प्रशासनद्वारा निष्क्रिय गरिएको छ।' : 'This account has been disabled. Please contact support.';
  } else if (err.code === 'auth/too-many-requests') {
    msg = lang === 'np' ? 'धेरै असफल प्रयासहरू भए। कृपया केही समयपछि पुन: प्रयास गर्नुहोस्।' : 'Too many failed attempts. Please wait a moment and try again.';
  } else if (err.code === 'auth/network-request-failed') {
    msg = lang === 'np' ? 'नेटवर्क जडान समस्या देखियो। कृपया इन्टरनेट जाँच गर्नुहोस्।' : 'Network error. Please check your internet connection and try again.';
  }
  return msg;
};

/** Google popup sign-in errors. Logs to the console the same way the modal always has. */
export const googleSignInErrorMessage = (err: any, lang: Language): string => {
  const isUserCancellation =
    err?.code === 'auth/popup-closed-by-user' ||
    err?.code === 'auth/cancelled-popup-request' ||
    (err?.message && (err.message.includes('popup-closed-by-user') || err.message.includes('cancelled-popup-request')));

  const isPopupBlocked =
    err?.code === 'auth/popup-blocked' ||
    (err?.message && err.message.includes('popup-blocked'));

  if (isUserCancellation) {
    console.info('Google sign-in popup was dismissed by user.');
    return lang === 'np'
      ? 'गूगल लगइन विन्डो बन्द गरियो। पुन: प्रयास गर्नुहोस् वा इमेल लगइन प्रयोग गर्नुहोस्।'
      : 'Google sign-in popup was closed. Please retry or use Email login.';
  }
  if (isPopupBlocked) {
    console.warn('Google sign-in popup was blocked by browser.');
    return lang === 'np'
      ? 'ब्राउजरले पपअप ब्लक गर्यो। कृपया पपअप अनुमति दिनुहोस् वा इमेल लगइन प्रयोग गर्नुहोस्।'
      : 'Sign-in popup was blocked by browser. Please allow popups for this site or use Email login.';
  }
  console.error('Google Sign In Error:', err);
  let msg = err?.message || 'Google sign in failed.';
  if (err?.code === 'auth/operation-not-allowed') {
    msg =
      lang === 'np'
        ? 'फायरबेस कन्सोलमा गूगल प्रमाणीकरण असक्षम छ। कृपया Firebase Console मा "Google" अन गर्नुहोस्।'
        : 'Google sign-in is disabled in Firebase Console. Enable "Google" under Authentication > Sign-in method.';
  } else if (err?.code === 'auth/unauthorized-domain') {
    msg =
      lang === 'np'
        ? 'यो डोमेन Firebase Auth अधिकृत सूचीमा छैन।'
        : 'This domain is not authorized for OAuth operations in Firebase Console.';
  } else if (err?.code === 'auth/account-exists-with-different-credential') {
    msg =
      lang === 'np'
        ? 'यो इमेल पहिले नै अर्को लगइन विधिबाट दर्ता छ। कृपया इमेल/पासवर्डबाट लगइन गर्नुहोस्।'
        : 'An account already exists with this email using another sign-in method. Please sign in with Email/Password.';
  }
  return msg;
};
