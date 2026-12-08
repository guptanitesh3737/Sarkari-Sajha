import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  BookOpen,
  Calendar,
  Award,
  ChevronRight,
  TrendingUp,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  Flag,
  ArrowUp,
  Mic
} from 'lucide-react';
import { useSpeechToText } from '../hooks/useSpeechToText';
import {
  UserProfile,
  Vacancy,
  Language,
  AiAssistantMessage,
  AiAssistantStructuredResponse,
  AiAssistantDatabaseMatch
} from '../types';
import { t } from '../utils/translations';
import { apiAuthOrLimitMessage } from '../lib/apiErrors';
import { auth } from '../lib/firebase';
import { INITIAL_USER_PROFILE } from '../data/seedData';

interface AiCareerAssistantProps {
  userProfile: UserProfile;
  vacancies: Vacancy[];
  lang: Language;
  onSelectVacancy?: (vacancy: Vacancy) => void;
  onStartQuiz?: (quizSetId: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const AiCareerAssistant: React.FC<AiCareerAssistantProps> = ({
  userProfile,
  vacancies,
  lang,
  onSelectVacancy,
  onStartQuiz,
  onNavigateTab
}) => {
  // Guests (signed out) still get the seed/demo profile from App; never greet them with that name.
  const isGuest = !auth.currentUser || userProfile.id === INITIAL_USER_PROFILE.id;
  const displayName = isGuest ? '' : (userProfile.name || '').split(' ')[0];

  const [messages, setMessages] = useState<AiAssistantMessage[]>(() => {
    // Short welcome only; suggested prompts are shown as chips below it.
    const hi = displayName ? (lang === 'np' ? `नमस्ते ${displayName}!` : `Namaste ${displayName}!`) : lang === 'np' ? 'नमस्ते!' : 'Namaste!';
    const initialWelcome: AiAssistantMessage = {
      id: 'msg_welcome',
      sender: 'assistant',
      text: lang === 'np'
        ? `${hi} सरकारी जागिर, लोक सेवा पाठ्यक्रम वा तयारी योजनाबारे सोध्नुहोस्।`
        : `${hi} Ask me about government jobs, Lok Sewa syllabus or a study plan.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    return [initialWelcome];
  });

  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [submittingFeedbackId, setSubmittingFeedbackId] = useState<string | null>(null);
  const [feedbackSuccessId, setFeedbackSuccessId] = useState<string | null>(null);
  const [flagCommentPromptId, setFlagCommentPromptId] = useState<string | null>(null);
  const [flagComment, setFlagComment] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const handleFeedbackRating = async (
    msg: AiAssistantMessage,
    rating: 'helpful' | 'not_helpful' | 'incorrect',
    comment?: string
  ) => {
    setSubmittingFeedbackId(msg.id);
    try {
      await fetch('/api/ai-assistant/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messageId: msg.id,
          userQuery: messages.find((m, i) => messages[i + 1]?.id === msg.id && m.sender === 'user')?.text || 'Query',
          aiResponseSnippet: msg.text.substring(0, 150),
          rating,
          feedbackText: comment,
          userId: userProfile.id
        })
      });

      setMessages(prev =>
        prev.map(m => (m.id === msg.id ? { ...m, feedbackRating: rating } : m))
      );
      setFeedbackSuccessId(msg.id);
      setFlagCommentPromptId(null);
      setFlagComment('');
      setTimeout(() => setFeedbackSuccessId(null), 3000);
    } catch (err) {
      console.error('Failed to submit AI feedback:', err);
    } finally {
      setSubmittingFeedbackId(null);
    }
  };

  const suggestedPrompts = [
    {
      label: lang === 'np' ? 'BSc Statistics को जागिर' : 'BSc Statistics jobs',
      prompt: 'What jobs are available for BSc Statistics?'
    },
    {
      label: lang === 'np' ? 'यस हप्ता म्याद सकिने' : 'Closing this week',
      prompt: 'Which vacancies close this week?'
    },
    {
      label: lang === 'np' ? 'मेरो योग्यता अनुसार जागिर' : 'Jobs for my qualification',
      prompt: 'What jobs match my qualification and profile?'
    },
    {
      label: lang === 'np' ? 'लोक सेवा पाठ्यक्रम' : 'Lok Sewa syllabus',
      prompt: 'What should I study for Lok Sewa Section Officer exam?'
    },
    {
      label: lang === 'np' ? '३० दिने तयारी तालिका' : '30-day study plan',
      prompt: 'Give me a 30-day preparation plan.'
    },
    {
      label: lang === 'np' ? 'कमजोर विषय पहिचान' : 'My weak topics',
      prompt: 'Which subjects are my weakest based on my quiz practice?'
    },
    {
      label: lang === 'np' ? '+२ उत्तीर्णका जागिरहरू' : '+2 level jobs',
      prompt: 'What government jobs can I apply for with a +2 (Higher Secondary) qualification?'
    }
  ];

  // Auto-scroll only after the user has sent a message (never on first load).
  const shouldAutoScrollRef = useRef(false);
  useEffect(() => {
    if (!shouldAutoScrollRef.current) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, loading]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputQuery).trim();
    if (!query || loading) return;

    const userMessage: AiAssistantMessage = {
      id: `msg_user_${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    shouldAutoScrollRef.current = true;
    setMessages(prev => [...prev, userMessage]);
    if (!textToSend) setInputQuery('');
    setLoading(true);

    try {
      const historyPayload = messages.slice(-4).map(m => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text
      }));

      const res = await fetch('/api/ai-assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          conversationHistory: historyPayload,
          userProfile: isGuest ? undefined : userProfile
        })
      });

      const gate = apiAuthOrLimitMessage(res);
      if (gate) {
        setMessages(prev => [...prev, {
          id: `msg_ai_gate_${Date.now()}`,
          sender: 'assistant',
          text: gate,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }]);
        return;
      }

      const json = await res.json();
      if (json.success && json.data) {
        const structured: AiAssistantStructuredResponse = json.data;
        const assistantMsg: AiAssistantMessage = {
          id: `msg_ai_${Date.now()}`,
          sender: 'assistant',
          text: lang === 'np' && structured.replySummaryNp ? structured.replySummaryNp : structured.replySummary,
          structuredData: structured,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isGroundingVerified: true
        };
        setMessages(prev => [...prev, assistantMsg]);
      } else {
        throw new Error('Invalid response from AI server');
      }
    } catch (err) {
      console.error('Error contacting AI Career Assistant:', err);
      // Fallback message
      const fallbackMsg: AiAssistantMessage = {
        id: `msg_ai_err_${Date.now()}`,
        sender: 'assistant',
        text: lang === 'np'
          ? 'माफ गर्नुहोस्, प्रत्यक्ष एआई सेवामा क्षणिक समस्या आएको छ। यद्यपि तपाईं तलका सुझाव र डाटाबेस फिल्टर प्रयोग गर्न सक्नुहुन्छ।'
          : 'I encountered a brief connection issue, but here is grounded advice from the SarkariSajha verified vacancy database.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, fallbackMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(id);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const onlyWelcome = messages.length === 1 && messages[0].id === 'msg_welcome';
  const lastAiId = [...messages].reverse().find(m => m.sender === 'assistant')?.id;

  const { isListening, toggleListening, isSupported: micSupported } = useSpeechToText({
    lang: lang === 'np' ? 'ne-NP' : 'en-US',
    onTranscript: (text) => setInputQuery(text)
  });

  const renderMatches = (matches: AiAssistantDatabaseMatch[]) => (
    <div className="ss-cards">
      {matches.map((item, i) => {
        const fullVac = vacancies.find(v => v.id === item.vacancyId);
        const days = typeof item.daysRemaining === 'number' ? item.daysRemaining : undefined;
        const soon = item.isClosingSoon || (days !== undefined && days <= 7);
        const tag = days !== undefined
          ? (lang === 'np' ? `${days} दिन बाँकी` : `${days} ${days === 1 ? 'day' : 'days'} left`)
          : item.deadline;
        const title = lang === 'np' && item.titleNp ? item.titleNp : item.title;
        const body = (
          <>
            <span className="org">{item.organization}</span>
            <span className="ttl">{title}</span>
            <span className="detail">
              {item.posts} {lang === 'np' ? 'पद' : item.posts === 1 ? 'post' : 'posts'} · {item.qualification}
            </span>
            <span className="foot">
              <span className={`ss-tag ${soon ? 'warn' : ''}`}>{tag}</span>
              {fullVac && onSelectVacancy && (
                <span className="ss-link">
                  {lang === 'np' ? 'हेर्नुहोस्' : 'View'}
                  <ChevronRight />
                </span>
              )}
            </span>
          </>
        );
        return fullVac && onSelectVacancy ? (
          <button key={i} type="button" className="ss-card" onClick={() => onSelectVacancy(fullVac)}>
            {body}
          </button>
        ) : (
          <div key={i} className="ss-card">{body}</div>
        );
      })}
    </div>
  );

  const renderDetails = (s: AiAssistantStructuredResponse) => {
    const sources = Array.isArray(s.officialSourceInfo) ? s.officialSourceInfo : [];
    const recs = Array.isArray(s.aiRecommendations) ? s.aiRecommendations : [];
    const g = s.generalGuidance;
    const tips = Array.isArray(g?.studyTips) ? g.studyTips : [];
    const plan = Array.isArray(g?.preparationPlan) ? g.preparationPlan : [];
    const weak = Array.isArray(g?.weakAreaAdvice) ? g.weakAreaAdvice : [];
    const list = (v: string[] | string | undefined) =>
      Array.isArray(v) ? <ul>{v.map((x, i) => <li key={i}>{x}</li>)}</ul> : typeof v === 'string' ? <ul><li>{v}</li></ul> : null;

    if (!sources.length && !recs.length && !tips.length && !plan.length && !weak.length) return null;
    return (
      <div className="ss-disclosures">
        {sources.length > 0 && (
          <Disclosure
            icon={<BookOpen />}
            label={lang === 'np' ? `${sources.length} आधिकारिक स्रोत` : `${sources.length} official ${sources.length === 1 ? 'source' : 'sources'}`}
          >
            {sources.map((o, i) => (
              <div key={i}>
                <b>{o.topic}</b>
                {list(o.rules)}
                {o.officialReference && <div className="ref">{o.officialReference}</div>}
              </div>
            ))}
          </Disclosure>
        )}
        {recs.length > 0 && (
          <Disclosure icon={<Sparkles />} label={lang === 'np' ? 'सुझावहरू' : 'Suggestions'}>
            {recs.map((r, i) => (
              <div key={i}>
                <b>{r.title}</b>
                {list(r.points)}
              </div>
            ))}
          </Disclosure>
        )}
        {(plan.length > 0 || tips.length > 0) && (
          <Disclosure icon={<Calendar />} label={lang === 'np' ? 'तयारी योजना' : 'Study plan'}>
            {tips.length > 0 && <div>{list(tips)}</div>}
            {plan.map((p, i) => (
              <div key={i}>
                <b>{p.dayRange}</b>
                {p.focus}
                {list(p.tasks)}
              </div>
            ))}
          </Disclosure>
        )}
        {weak.length > 0 && (
          <Disclosure icon={<TrendingUp />} label={lang === 'np' ? 'कमजोर विषय' : 'Weak topics'}>
            {weak.map((w, i) => (
              <div key={i}>
                <b>{w.topic} · {w.identifiedAccuracy}%</b>
                {w.remedy}
              </div>
            ))}
          </Disclosure>
        )}
      </div>
    );
  };

  return (
    <div className="ss max-w-3xl mx-auto w-full min-w-0 flex flex-col gap-5 pt-6 sm:pt-8 pb-4">
      {/* Title */}
      <div className="min-w-0 px-1">
        <div className="ss-eyebrow">
          <Sparkles />
          <span>{lang === 'np' ? 'प्रत्यक्ष भर्ना डाटामा आधारित' : 'Grounded in live vacancies'}</span>
        </div>
        <h1 className="ss-title">{lang === 'np' ? 'एआई सहायक' : 'AI Assistant'}</h1>
      </div>

      {/* Thread */}
      <div className="ss-thread">
        {messages.map((msg) => {
          const isAi = msg.sender === 'assistant';
          const s = msg.structuredData;
          const isWelcome = msg.id === 'msg_welcome';
          const isLatest = msg.id === lastAiId;
          const text = isAi && lang === 'np' && s?.replySummaryNp ? s.replySummaryNp : msg.text;

          let bubbles = splitIntoBubbles(text);
          let hello: string | null = null;
          if (isWelcome) {
            const m = /^(.+?[!।])\s+(.*)$/s.exec(text);
            if (m) {
              hello = m[1];
              bubbles = [m[2]];
            }
          }

          const recommendedQuiz = s?.aiRecommendations?.find(r => r.recommendedQuizId);
          const followUps = isLatest && !loading && Array.isArray(s?.suggestedNextQuestions) ? s!.suggestedNextQuestions : [];

          return (
            <div key={msg.id} className={`ss-run ${isAi ? '' : 'me'} ${isAi && !isLatest ? 'older' : ''}`}>
              {hello && <img src="/illustrations/laptop.svg" alt="" className="w-28 h-28 -mb-1" />}
              {hello && <div className="ss-bubble hello">{hello}</div>}
              {bubbles.map((b, i) => (
                <div key={i} className={`ss-bubble ${i === bubbles.length - 1 ? 'tail' : ''}`}>
                  {b}
                </div>
              ))}

              {isAi && s && Array.isArray(s.databaseMatches) && s.databaseMatches.length > 0 && renderMatches(s.databaseMatches)}
              {isAi && s && renderDetails(s)}

              {!isWelcome && (
                <div className="ss-meta">
                  {isAi && s && (
                    <>
                      <Sparkles />
                      <span>{lang === 'np' ? 'प्रत्यक्ष डाटाबाट' : 'From live vacancy data'}</span>
                      <span className="ss-dot" />
                    </>
                  )}
                  <span>{msg.timestamp}</span>
                </div>
              )}

              {isAi && !isWelcome && (
                <div className="ss-actions">
                  <button type="button" className="ss-icon-btn" aria-label={lang === 'np' ? 'कपी' : 'Copy'} onClick={() => handleCopy(text, msg.id)}>
                    {copiedMsgId === msg.id ? <Check /> : <Copy />}
                  </button>
                  <button
                    type="button"
                    className="ss-icon-btn"
                    aria-label={lang === 'np' ? 'उपयोगी' : 'Helpful'}
                    aria-pressed={msg.feedbackRating === 'helpful'}
                    disabled={submittingFeedbackId === msg.id}
                    onClick={() => handleFeedbackRating(msg, 'helpful')}
                  >
                    <ThumbsUp />
                  </button>
                  <button
                    type="button"
                    className="ss-icon-btn"
                    aria-label={lang === 'np' ? 'उपयोगी छैन' : 'Not helpful'}
                    aria-pressed={msg.feedbackRating === 'not_helpful'}
                    disabled={submittingFeedbackId === msg.id}
                    onClick={() => handleFeedbackRating(msg, 'not_helpful')}
                  >
                    <ThumbsDown />
                  </button>
                  <button
                    type="button"
                    className={`ss-icon-btn ${msg.feedbackRating === 'incorrect' ? 'on' : ''}`}
                    aria-label={lang === 'np' ? 'गलत जानकारी रिपोर्ट गर्नुहोस्' : 'Report an error'}
                    aria-pressed={flagCommentPromptId === msg.id}
                    disabled={submittingFeedbackId === msg.id}
                    onClick={() => setFlagCommentPromptId(flagCommentPromptId === msg.id ? null : msg.id)}
                  >
                    <Flag />
                  </button>
                  {feedbackSuccessId === msg.id && <span className="ss-toast">{lang === 'np' ? 'धन्यवाद' : 'Thanks'}</span>}
                </div>
              )}

              {flagCommentPromptId === msg.id && (
                <form
                  className="ss-report"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (flagComment.trim()) handleFeedbackRating(msg, 'incorrect', flagComment);
                  }}
                >
                  <input
                    autoFocus
                    className="ss-input"
                    value={flagComment}
                    onChange={e => setFlagComment(e.target.value)}
                    placeholder={lang === 'np' ? 'के गलत थियो?' : 'What was wrong?'}
                  />
                  <button type="submit" className="ss-send" aria-label={lang === 'np' ? 'पठाउनुहोस्' : 'Send report'} disabled={!flagComment.trim() || submittingFeedbackId === msg.id}>
                    <ArrowUp />
                  </button>
                </form>
              )}

              {(followUps.length > 0 || (isLatest && recommendedQuiz && onStartQuiz)) && (
                <div className="ss-chips scroll" style={{ marginTop: 4 }}>
                  {isLatest && recommendedQuiz && onStartQuiz && (
                    <button type="button" className="ss-chip" onClick={() => onStartQuiz(recommendedQuiz.recommendedQuizId!)}>
                      <Award />
                      {recommendedQuiz.recommendedQuizTitle || (lang === 'np' ? 'अभ्यास क्विज' : 'Practice quiz')}
                    </button>
                  )}
                  {followUps.map((q, i) => (
                    <button key={i} type="button" className="ss-chip" disabled={loading} onClick={() => handleSendMessage(q)}>
                      {q}
                      <ChevronRight />
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="ss-run">
            <div className="ss-typing" role="status" aria-label={lang === 'np' ? 'उत्तर लेख्दै' : 'Assistant is typing'}>
              <i /><i /><i />
            </div>
            <div className="ss-meta">{lang === 'np' ? 'खोजी गर्दै…' : 'Searching vacancies…'}</div>
          </div>
        )}

        {onlyWelcome && (
          <div className="ss-chips" style={{ marginTop: 14 }}>
            {suggestedPrompts.map((sp, idx) => (
              <button key={idx} type="button" className="ss-chip" disabled={loading} onClick={() => handleSendMessage(sp.prompt)}>
                {sp.label}
              </button>
            ))}
          </div>
        )}

        <div ref={messagesEndRef} className="scroll-mb-[calc(170px+env(safe-area-inset-bottom))] md:scroll-mb-28" />
      </div>

      {/* Composer: floats above the mobile bottom nav (~88px + safe area). */}
      <div className="sticky z-20 bottom-[calc(88px+env(safe-area-inset-bottom))] md:bottom-4">
        <form
          className="ss-composer"
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
        >
          <input
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            placeholder={lang === 'np' ? 'सरकारी जागिर, पाठ्यक्रम वा तयारीबारे सोध्नुहोस्' : 'Ask about jobs, deadlines or syllabus'}
            aria-label={lang === 'np' ? 'सन्देश' : 'Message'}
            disabled={loading}
          />
          {micSupported && (
            <button
              type="button"
              className={`ss-icon-btn ${isListening ? 'ss-listening' : ''}`}
              aria-label={lang === 'np' ? 'बोलेर सोध्नुहोस्' : 'Speak'}
              aria-pressed={isListening}
              onClick={toggleListening}
            >
              <Mic />
            </button>
          )}
          <button type="submit" className="ss-send" disabled={!inputQuery.trim() || loading} aria-label={lang === 'np' ? 'पठाउनुहोस्' : 'Send'}>
            <ArrowUp />
          </button>
        </form>
        <div className="ss-fine">
          {lang === 'np'
            ? 'एआई गलत हुन सक्छ। अन्तिम नियम लोक सेवा आयोगले तय गर्छ।'
            : 'AI can be wrong. Final rules are set by Lok Sewa Aayog.'}
        </div>
      </div>
    </div>
  );
};

/** Splits a long reply into 1–3 short bubbles at paragraph or sentence breaks. */
function splitIntoBubbles(text: string): string[] {
  const clean = (text || '').trim();
  if (!clean) return [''];
  const paras = clean.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  if (paras.length > 1) {
    if (paras.length <= 3) return paras;
    return [paras[0], paras[1], paras.slice(2).join('\n\n')];
  }
  if (clean.length <= 180) return [clean];
  const sentences = clean.match(/[^.!?।]+[.!?।]+(\s+|$)|[^.!?।]+$/g)?.map(s => s.trim()).filter(Boolean) || [clean];
  if (sentences.length < 2) return [clean];
  const target = Math.ceil(clean.length / Math.min(3, sentences.length));
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && cur.length + s.length > target && out.length < 2) {
      out.push(cur);
      cur = s;
    } else {
      cur = cur ? `${cur} ${s}` : s;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** A collapsed pill that opens to show detail (sources, plan, weak topics). */
const Disclosure: React.FC<{ icon: React.ReactNode; label: string; children: React.ReactNode }> = ({ icon, label, children }) => (
  <details className="ss-sources">
    <summary>
      {icon}
      <span>{label}</span>
      <ChevronRight className="ss-chev" />
    </summary>
    <div className="body">{children}</div>
  </details>
);
