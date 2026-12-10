import React, { useState, useEffect } from 'react';
import { X, ExternalLink, Megaphone } from 'lucide-react';
import { Announcement, Language } from '../types';

const dismissKey = (id: string) => `dismissed_ann_${id}`;

/**
 * Published announcement shown as a slim, dismissible one-line strip under the
 * header (previously a full-screen modal). "Read more" expands it in place.
 * Dismissal is remembered per announcement id in localStorage.
 * (File/export name kept for compatibility with existing imports.)
 */
export const AnnouncementPopupModal: React.FC<{ lang?: Language }> = ({ lang = 'en' }) => {
  const [active, setActive] = useState<Announcement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const np = lang === 'np';

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        // Public, edge-cached API (published, started, not expired) instead of a direct Firestore
        // read, so the Firestore SDK is not needed on page load.
        const res = await fetch('/api/announcements');
        const data = res.ok ? await res.json() : [];
        const announcements: Announcement[] = Array.isArray(data) ? data : [];
        const found = announcements.find((a) => {
          if (a.status !== 'PUBLISHED' || !a.popup_enabled) return false;
          if (a.expires_at && new Date(a.expires_at).getTime() < Date.now()) return false;
          try {
            if (localStorage.getItem(dismissKey(a.id))) return false;
          } catch {
            // Storage unavailable: still show it.
          }
          return true;
        });
        if (found && !cancelled) setActive(found);
      } catch (err) {
        console.error('Error checking announcements:', err);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const dismiss = () => {
    if (active) {
      try {
        localStorage.setItem(dismissKey(active.id), 'true');
      } catch {
        // ignore
      }
    }
    setActive(null);
  };

  if (!active) return null;

  const dot =
    active.priority === 'urgent' ? 'bg-rose-500' : active.priority === 'high' ? 'bg-amber-500' : 'bg-emerald-500';
  const details =
    active.full_content && active.full_content !== active.short_description ? active.full_content : active.short_description;
  const hasMore = !!details || !!active.CTA_url;

  return (
    <div role="region" aria-label={np ? 'सूचना' : 'Announcement'} className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3">
      <div className="rounded-2xl bg-white/85 dark:bg-slate-900/80 backdrop-blur ring-1 ring-black/[0.05] dark:ring-white/10 text-ink dark:text-slate-100">
        <div className="flex items-center gap-2.5 pl-3.5 pr-1.5 py-1.5">
          <span className="relative shrink-0 inline-flex">
            <Megaphone className="w-4 h-4 text-ink-soft dark:text-slate-400" />
            <span className={`absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full ${dot}`} />
          </span>
          <p className="flex-1 min-w-0 truncate text-[13px] font-medium">{active.title}</p>
          {hasMore && (
            <button
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="shrink-0 h-8 px-2.5 rounded-full text-[13px] text-ink-soft hover:text-ink dark:text-slate-400 dark:hover:text-white transition"
            >
              {expanded ? (np ? 'कम' : 'Less') : np ? 'थप पढ्नुहोस्' : 'Read more'}
            </button>
          )}
          <button
            onClick={dismiss}
            aria-label={np ? 'सूचना बन्द गर्नुहोस्' : 'Dismiss announcement'}
            className="shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-full text-ink-soft hover:text-ink hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {expanded && (
          <div className="px-3.5 pb-3 pt-0.5 space-y-2.5">
            {details && <p className="text-[13px] leading-relaxed text-ink-soft dark:text-slate-400 whitespace-pre-line">{details}</p>}
            {active.CTA_url && (
              <a
                href={active.CTA_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-ink dark:bg-white text-white dark:text-ink text-xs font-medium"
              >
                {active.CTA_text || (np ? 'सूचना हेर्नुहोस्' : 'View notice')}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
