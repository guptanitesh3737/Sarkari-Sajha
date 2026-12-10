import React from 'react';
import { Tr } from './helpers';
import { primary, secondary } from './styles';

interface InboxSentPanelProps {
  tr: Tr;
  /** Body text under "Check your inbox" (already translated). */
  message: string;
  loading: boolean;
  cooldown: number;
  onResend: () => void;
  onBack: () => void;
}

/** "Check your inbox" confirmation shown after a sign-in link or password-reset link is sent. */
export const InboxSentPanel: React.FC<InboxSentPanelProps> = ({ tr, message, loading, cooldown, onResend, onBack }) => (
  <div className="flex flex-col gap-3.5">
    <div className="p-4 bg-[#ecfdf5] rounded-2xl text-[13px] text-ink-soft leading-relaxed">
      <div className="font-semibold text-[#047857] mb-1">{tr('Check your inbox', 'इनबक्स जाँच्नुहोस्')}</div>
      {message}
    </div>
    <button type="button" onClick={onResend} disabled={loading || cooldown > 0} className={secondary}>
      {cooldown > 0 ? tr(`Resend link (${cooldown}s)`, `पुनः पठाउनुहोस् (${cooldown}s)`) : tr('Resend link', 'पुनः पठाउनुहोस्')}
    </button>
    <button type="button" onClick={onBack} className={primary}>
      {tr('Back to sign in', 'लगइनमा फर्कनुहोस्')}
    </button>
  </div>
);
