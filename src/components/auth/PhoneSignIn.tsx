import React from 'react';
import { RefreshCw } from 'lucide-react';
import { PhoneAuth } from './usePhoneAuth';
import { Tr } from './helpers';
import { field, input, primary, linkBtn } from './styles';

/** Mobile / Email segmented control (only rendered when phone sign-in is enabled). */
export const AuthMethodTabs: React.FC<{
  authMethod: 'email' | 'phone';
  onSelect: (id: 'email' | 'phone') => void;
  tr: Tr;
}> = ({ authMethod, onSelect, tr }) => (
  <div className="flex gap-1 p-1 bg-sky-50 rounded-full" role="tablist">
    {([
      ['phone', tr('Mobile', 'मोबाइल')],
      ['email', tr('Email', 'इमेल')]
    ] as const).map(([id, label]) => (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={authMethod === id}
        onClick={() => onSelect(id)}
        className={`flex-1 h-10 rounded-full text-sm text-ink transition ${authMethod === id ? 'bg-white shadow-[0_1px_2px_rgb(11_18_32/0.08)]' : ''}`}
      >
        {label}
      </button>
    ))}
  </div>
);

/** Phone number entry, then the 6-digit SMS code step. */
export const PhoneSignIn: React.FC<{ phone: PhoneAuth; loading: boolean; tr: Tr }> = ({ phone, loading, tr }) =>
  phone.otpStep === 'phone' ? (
    <form onSubmit={phone.handleSendOTP} className="flex flex-col gap-[18px]">
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-ink">{tr('Mobile number', 'मोबाइल नम्बर')}</span>
        <div className={field}>
          <select
            value={phone.countryCode}
            onChange={(e) => phone.setCountryCode(e.target.value)}
            aria-label={tr('Country code', 'देश कोड')}
            className="text-[14.5px] text-ink-soft bg-transparent pr-2.5 border-r border-[#e4e7ec] focus:outline-none"
          >
            <option value="+977">+977</option>
            <option value="+91">+91</option>
            <option value="+1">+1</option>
            <option value="+44">+44</option>
          </select>
          <input
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={phone.phoneNumber}
            onChange={(e) => phone.setPhoneNumber(e.target.value)}
            placeholder="98XXXXXXXX"
            required
            className={input}
          />
        </div>
        <span className="text-xs text-[#667085]">{tr('We’ll text you a 6-digit code.', 'तपाईंको फोनमा ६ अङ्कको कोड पठाइनेछ।')}</span>
      </label>
      <button type="submit" disabled={loading} className={primary}>
        {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : tr('Continue', 'अगाडि बढ्नुहोस्')}
      </button>
    </form>
  ) : (
    <form onSubmit={phone.handleVerifyOTP} className="flex flex-col gap-[18px]">
      <label className="flex flex-col gap-1.5">
        <span className="flex items-center justify-between text-[13px] font-medium text-ink">
          {tr('6-digit code', '६ अङ्कको कोड')}
          <button type="button" onClick={() => phone.setOtpStep('phone')} className={linkBtn}>
            {tr('Change number', 'नम्बर फेर्नुहोस्')}
          </button>
        </span>
        <div className={field}>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={phone.verificationCode}
            onChange={(e) => phone.setVerificationCode(e.target.value.replace(/\D/g, ''))}
            placeholder="••••••"
            required
            className={`${input} text-center tracking-[0.5em] font-semibold`}
          />
        </div>
      </label>
      <div className="flex items-center justify-between text-[13px] text-ink-soft">
        <span>{phone.resendTimer > 0 ? tr(`Resend in ${phone.resendTimer}s`, `${phone.resendTimer}s पछि पुनः पठाउनुहोस्`) : tr("Didn't get it?", 'कोड आएन?')}</span>
        {phone.resendTimer === 0 && (
          <button type="button" onClick={phone.handleSendOTP} className={linkBtn}>
            {tr('Resend code', 'पुनः पठाउनुहोस्')}
          </button>
        )}
      </div>
      <button type="submit" disabled={loading} className={primary}>
        {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : tr('Verify and sign in', 'पुष्टि गरी लगइन')}
      </button>
    </form>
  );
