import React from 'react';
import { Mail, LogOut, UserPlus } from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { sendVerifyEmail } from '../../lib/emailLink';
import { Tr } from './helpers';
import { primary, secondary } from './styles';

interface AccountPanelProps {
  currentUser: FirebaseUser;
  tr: Tr;
  loading: boolean;
  setLoading: (v: boolean) => void;
  setErrorMsg: (v: string | null) => void;
  setSuccessMsg: (v: string | null) => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
}

/** Signed-in view: profile summary, verification status, resend verification, switch account and sign out. */
export const AccountPanel: React.FC<AccountPanelProps> = ({
  currentUser,
  tr,
  loading,
  setLoading,
  setErrorMsg,
  setSuccessMsg,
  onSwitchAccount,
  onSignOut
}) => (
  <div className="flex flex-col gap-3.5">
    <div className="p-4 bg-sky-50 rounded-2xl flex items-center gap-3">
      <div className="w-11 h-11 rounded-full bg-ink text-white font-semibold flex items-center justify-center shrink-0">
        {(currentUser.displayName || currentUser.email || 'U').charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-ink truncate">{currentUser.displayName || tr('SarkariSajha user', 'सरकारी साझा प्रयोगकर्ता')}</div>
        <div className="text-xs text-[#667085] truncate">{currentUser.phoneNumber || currentUser.email}</div>
        {currentUser.email && (
          <span
            className="mt-1 inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full"
            style={currentUser.emailVerified ? { background: '#d1fae5', color: '#047857' } : { background: '#fef3c7', color: '#92400e' }}
          >
            {currentUser.emailVerified ? tr('✓ Email verified', '✓ इमेल प्रमाणित') : tr('Email not verified', 'इमेल प्रमाणित छैन')}
          </span>
        )}
      </div>
    </div>

    {currentUser.email && !currentUser.emailVerified && (
      <button
        onClick={async () => {
          try {
            setLoading(true);
            await sendVerifyEmail(currentUser);
            setSuccessMsg(tr(`Verification email sent to ${currentUser.email}.`, `इमेल पुष्टीकरण लिङ्क ${currentUser.email} मा पठाइयो।`));
          } catch (err: any) {
            setErrorMsg(err.message || 'Failed to send verification email.');
          } finally {
            setLoading(false);
          }
        }}
        disabled={loading}
        className={secondary}
      >
        <Mail className="w-4 h-4" />
        {tr('Resend verification email', 'पुष्टीकरण इमेल पुनः पठाउनुहोस्')}
      </button>
    )}

    <button type="button" onClick={onSwitchAccount} disabled={loading} className={secondary}>
      <UserPlus className="w-4 h-4" />
      {tr('Switch account', 'अर्को खाता')}
    </button>
    <button type="button" onClick={onSignOut} disabled={loading} className={`${primary} !bg-[#be123c] hover:!bg-[#9f1239] !shadow-none`}>
      <LogOut className="w-4 h-4" />
      {tr('Sign out', 'साइन आउट')}
    </button>
  </div>
);
