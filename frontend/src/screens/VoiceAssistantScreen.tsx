import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CommitSummary } from '../components/CommitSummary';
import { MicButton } from '../components/MicButton';
import { ReviewCard } from '../components/ReviewCard';
import { useApp } from '../state/AppContext';
import * as api from '../services/api';
import type { LanguageHint, PipelineResponse } from '../types/api';
import { errorMessage } from '../utils/errors';
import { applyPatches, buildReviewFields, type ReviewField } from '../utils/review';

interface VoiceAssistantScreenProps {
  onOpenDeliveries?: () => void;
}

export interface VoiceHistoryItem {
  id: string;
  timestamp: string;
  language: string;
  langVariant: 'hinglish' | 'hindi' | 'english';
  status: string;
  userSpeech: string;
  systemAction: string;
}

export const SAMPLE_VOICE_HISTORY: VoiceHistoryItem[] = [
  {
    id: 'hist-1',
    timestamp: 'Today, 11:15 AM',
    language: 'Hinglish Voice',
    langVariant: 'hinglish',
    status: 'Order 1 Executed',
    userSpeech: 'Sharmaji ko 20 packet Gemini Sunflower Oil bhejo, delivery kal subah 11 baje',
    systemAction: 'Created wholesale Order 1 for Sharma Kirana Store (20 packets Gemini Sunflower Oil · ₹2,900 Paid). Scheduled dispatch for Tomorrow, 11:00 AM.',
  },
  {
    id: 'hist-2',
    timestamp: 'Today, 10:40 AM',
    language: 'Hindi Voice',
    langVariant: 'hindi',
    status: 'Stock Updated',
    userSpeech: 'Inventory mein 50 bag Madhur sugar add karo, wholesale rate 2150 per bag',
    systemAction: 'Updated inventory: +50 bags Madhur Pure Crystal Sugar (50kg Bag) @ ₹2,150/bag. Total stock updated to 78 bags.',
  },
  {
    id: 'hist-3',
    timestamp: 'Today, 09:20 AM',
    language: 'Hinglish Voice',
    langVariant: 'hinglish',
    status: 'Order 2 Dispatched',
    userSpeech: 'Verma Provision Store ka 15 bag basmati chawal dispatch ready mark karo, Cash on Delivery',
    systemAction: 'Delivery Order 2 for Verma Provision Store marked In Transit. Dispatched for afternoon route (04:00 PM), ₹306 COD pending collection.',
  },
];

export function VoiceAssistantScreen({ onOpenDeliveries }: VoiceAssistantScreenProps) {
  const {
    drafts,
    upsertDraft,
    removeDraft,
    lastCommit,
    setLastCommit,
    preferences,
    setPreferences,
  } = useApp();
  const [text, setText] = useState('');
  const [transcriptDraft, setTranscriptDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pipeline, setPipeline] = useState<PipelineResponse | null>(null);
  const [edits, setEdits] = useState<Record<string, unknown>>({});
  const [autoConfirmEligible, setAutoConfirmEligible] = useState(false);
  const [showTypedInput, setShowTypedInput] = useState(false);
  const [, setMicPermission] = useState<'prompt' | 'granted' | 'denied' | 'unknown'>('unknown');
  const [showMicPrompt, setShowMicPrompt] = useState(false);
  const [history, setHistory] = useState<VoiceHistoryItem[]>(SAMPLE_VOICE_HISTORY);

  useEffect(() => {
    let isMounted = true;
    async function checkMicPermission() {
      try {
        const alreadyPrompted = window.sessionStorage.getItem('vanivyappar.mic_prompted');
        if (alreadyPrompted === 'true') {
          return;
        }

        if (navigator.permissions && typeof navigator.permissions.query === 'function') {
          const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          if (!isMounted) return;
          setMicPermission(status.state as 'prompt' | 'granted' | 'denied');
          if (status.state === 'prompt') {
            setShowMicPrompt(true);
          }
          status.onchange = () => {
            if (isMounted) {
              setMicPermission(status.state as 'prompt' | 'granted' | 'denied');
              if (status.state === 'granted') setShowMicPrompt(false);
            }
          };
        } else {
          if (isMounted) setShowMicPrompt(true);
        }
      } catch {
        if (isMounted && window.sessionStorage.getItem('vanivyappar.mic_prompted') !== 'true') {
          setShowMicPrompt(true);
        }
      }
    }

    void checkMicPermission();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    void api
      .listCommits(20)
      .then((commits) => {
        if (!mounted) return;
        if (commits.length === 0) {
          setHistory(SAMPLE_VOICE_HISTORY);
          return;
        }
        setHistory(
          commits.map((commit) => ({
            id: commit.id,
            timestamp: commit.createdAt ? new Date(commit.createdAt).toLocaleString() : '',
            language: 'Voice',
            langVariant: 'english' as const,
            status: commit.status === 'undone' ? 'Undone' : 'Committed',
            userSpeech: commit.summary || 'Voice command',
            systemAction: commit.summary || 'Action recorded from voice/text input.',
          })),
        );
      })
      .catch(() => {
        if (mounted) setHistory(SAMPLE_VOICE_HISTORY);
      });
    return () => {
      mounted = false;
    };
  }, [lastCommit?.id]);

  async function handleRequestPermission() {
    try {
      if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
        setMicPermission('granted');
        setShowMicPrompt(false);
        window.sessionStorage.setItem('vanivyappar.mic_prompted', 'true');
      } else {
        setShowMicPrompt(false);
      }
    } catch {
      setMicPermission('denied');
      setShowMicPrompt(false);
      window.sessionStorage.setItem('vanivyappar.mic_prompted', 'true');
    }
  }

  const activeDraft = drafts.find((draft) => draft.status === 'pending') ?? drafts[0] ?? null;
  const fields = useMemo(
    () => buildReviewFields(activeDraft, pipeline?.parse ?? null),
    [activeDraft, pipeline?.parse],
  );

  async function runPipeline(task: Promise<PipelineResponse>) {
    setBusy(true);
    setError(null);
    try {
      const result = await task;
      setPipeline(result);
      setTranscriptDraft(result.transcript ?? '');
      setEdits({});
      if (result.pending) upsertDraft(result.pending);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  function handleTextSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (text.trim() === '') return;
    void runPipeline(
      api.sendText({
        text: text.trim(),
        mode: preferences.pipelineMode,
        languageHint: preferences.languageHint,
        autoConfirmEligible,
      }),
    );
  }

  function handleTranscriptSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (transcriptDraft.trim() === '') return;
    void runPipeline(
      api.sendText({
        text: transcriptDraft.trim(),
        mode: preferences.pipelineMode,
        languageHint: preferences.languageHint,
        autoConfirmEligible,
      }),
    );
  }

  function handleAudio(blob: Blob, filename: string) {
    return runPipeline(
      api.sendVoice({
        audio: blob,
        filename,
        mode: preferences.pipelineMode,
        languageHint: preferences.languageHint,
        autoConfirmEligible,
      }),
    );
  }

  function handleValueChange(field: ReviewField, value: unknown) {
    const path = field.path;
    if (!path) return;
    setEdits((previous) => ({ ...previous, [path]: value }));
  }

  async function handleSubmitDraft() {
    if (!activeDraft) return;
    setBusy(true);
    setError(null);
    try {
      let draft = activeDraft;
      if (Object.keys(edits).length > 0) {
        draft = await api.patchPending(draft.id, {
          expectedVersion: draft.version,
          payload: applyPatches(draft.payload, edits),
          summary: draft.summary ?? undefined,
        });
        upsertDraft(draft);
      }
      const result = await api.confirmPending(draft.id);
      removeDraft(draft.id);
      setEdits({});
      setLastCommit(result.commit);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    if (!activeDraft) return;
    setBusy(true);
    setError(null);
    try {
      await api.rejectPending(activeDraft.id);
      removeDraft(activeDraft.id);
      setEdits({});
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    if (!lastCommit) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api.undoCommit(lastCommit.id);
      setLastCommit(result.commit);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="screen screen--voice" aria-labelledby="voice-assistant-heading">
      {/* Microphone Permission Request Modal */}
      {showMicPrompt ? (
        <div className="mic-permission-overlay" role="dialog" aria-modal="true" aria-labelledby="mic-permission-title">
          <div className="mic-permission-card">
            <div className="mic-permission-icon-wrap" aria-hidden="true">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            </div>
            <h3 id="mic-permission-title">Allow Microphone Access</h3>
            <p className="mic-permission-text">
              VaniVyappar uses your voice to record orders, update stock, and manage your shop hands-free in Hindi, Hinglish, or English.
            </p>
            <div className="mic-permission-actions">
              <button
                type="button"
                className="button button--primary mic-allow-btn"
                onClick={handleRequestPermission}
              >
                🎙️ Allow Microphone Access
              </button>
              <button
                type="button"
                className="button button--ghost mic-dismiss-btn"
                onClick={() => {
                  setShowMicPrompt(false);
                  window.sessionStorage.setItem('vanivyappar.mic_prompted', 'true');
                }}
              >
                Not Now
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}

      <div className="voice-assistant-column">
        {/* Top Controls: Order Type on left, Choose Language on right, with rounded boxes */}
        <div className="voice-side-by-side-bar">
          <div className="control-side-group">
            <span className="control-side-label">Order Type</span>
            <div className="control-box-group" role="group" aria-label="Order Type">
              <button
                type="button"
                className={`control-box-btn ${preferences.pipelineMode === 'short' ? 'control-box-btn--active' : ''}`}
                onClick={() => setPreferences({ pipelineMode: 'short' })}
                title="Fast single-step command mode"
              >
                ⚡ Short Order
              </button>
              <button
                type="button"
                className={`control-box-btn ${preferences.pipelineMode === 'large' ? 'control-box-btn--active' : ''}`}
                onClick={() => setPreferences({ pipelineMode: 'large' })}
                title="Multi-operation or bulk instruction mode"
              >
                📦 Large Order
              </button>
            </div>
          </div>

          <div className="control-side-group">
            <span className="control-side-label">Choose Language</span>
            <div className="control-box-group" role="group" aria-label="Choose Language">
              {(
                [
                  { id: 'hi_en', label: 'Hinglish' },
                  { id: 'hi', label: 'हिंदी' },
                  { id: 'en', label: 'English' },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  className={`control-box-btn ${preferences.languageHint === lang.id ? 'control-box-btn--active' : ''}`}
                  onClick={() => setPreferences({ languageHint: lang.id as LanguageHint })}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Dedicated Voice Assistant Card with Big Mic */}
        <div className="voice-assistant-card">
          <div className="voice-card-header">
            <span className="voice-indicator-dot" aria-hidden="true" />
            <h2 id="voice-assistant-heading" className="voice-card-title">
              Voice Assistant
            </h2>
          </div>

          <div className="voice-card-status-headline">
            Ready to listen
          </div>

          <p className="voice-card-description">
            Speak naturally in Hindi, Hinglish, or English.
          </p>

          <div className="voice-mic-stage">
            <MicButton
              mode={preferences.micMode}
              onModeChange={(micMode) => setPreferences({ micMode })}
              onAudio={handleAudio}
              disabled={busy}
              size="large"
              showModeToggle={false}
            />
          </div>

          {/* Quick Voice Hints */}
          <div className="voice-hints">
            <span className="voice-hints-label">Try saying:</span>
            <div className="voice-hints-list">
              <span className="voice-hint-chip">"Add 50 bags sugar to inventory"</span>
              <span className="voice-hint-chip">"Sharmaji ko 20 packet tel bhejo"</span>
              <span className="voice-hint-chip">"Delivery schedule kal subah 11 baje"</span>
            </div>
          </div>

          <form className="voice-transcript-box" onSubmit={handleTranscriptSubmit}>
            <label className="voice-transcript-label" htmlFor="voice-transcript-input">
              Transcription
            </label>
            <textarea
              id="voice-transcript-input"
              className="voice-transcript-input"
              value={transcriptDraft}
              onChange={(event) => setTranscriptDraft(event.target.value)}
              placeholder="Voice transcription will appear here..."
              rows={3}
              disabled={busy}
            />
            <div className="voice-transcript-actions">
              <button
                type="submit"
                className="button button--primary"
                disabled={busy || transcriptDraft.trim() === ''}
              >
                {busy ? 'Processing…' : 'Process transcription'}
              </button>
            </div>
          </form>
        </div>

        {/* Collapsible Typing Fallback for Shopkeeper */}
        <div className="typing-fallback-container">
          <button
            type="button"
            className="typing-toggle-btn"
            onClick={() => setShowTypedInput((prev) => !prev)}
            aria-expanded={showTypedInput}
          >
            <span className="typing-toggle-content">
              <svg
                className="keyboard-icon"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="4" width="20" height="16" rx="2" ry="2" />
                <line x1="6" y1="8" x2="6.01" y2="8" />
                <line x1="10" y1="8" x2="10.01" y2="8" />
                <line x1="14" y1="8" x2="14.01" y2="8" />
                <line x1="18" y1="8" x2="18.01" y2="8" />
                <line x1="6" y1="12" x2="6.01" y2="12" />
                <line x1="10" y1="12" x2="10.01" y2="12" />
                <line x1="14" y1="12" x2="14.01" y2="12" />
                <line x1="18" y1="12" x2="18.01" y2="12" />
                <line x1="8" y1="16" x2="16" y2="16" />
              </svg>
              <span>Type instruction instead</span>
            </span>
            <span className="typing-chevron" aria-hidden="true">
              {showTypedInput ? '▲' : '▼'}
            </span>
          </button>

          {showTypedInput && (
            <form onSubmit={handleTextSubmit} className="typed-form-content">
              <input
                type="text"
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="e.g. Sharmaji ko 20 packet tel bhejo, delivery kal sham 5 baje"
                disabled={busy}
                aria-label="Instruction text"
              />
              <button
                className="button button--primary"
                type="submit"
                disabled={busy || text.trim() === ''}
              >
                {busy ? 'Processing…' : 'Process'}
              </button>
            </form>
          )}
        </div>

        {/* Chat & Voice History Column */}
        <section className="voice-chat-history-panel" aria-labelledby="chat-history-heading">
          <div className="voice-chat-history-header">
            <div className="voice-chat-history-title-wrap">
              <h3 id="chat-history-heading" className="voice-chat-history-title">
                <span aria-hidden="true">💬</span> Voice &amp; Chat History
              </h3>
              <p className="voice-chat-history-subtitle">
                Recent natural voice commands and automated executions.
              </p>
            </div>
            <span className="voice-chat-history-count-badge">
              {history.length} Records
            </span>
          </div>

          <div className="voice-chat-history-list">
            {history.map((item) => (
              <div key={item.id} className="voice-chat-history-card">
                <div className="voice-chat-item-meta">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className={`voice-chat-lang-pill voice-chat-lang-pill--${item.langVariant}`}>
                      <span aria-hidden="true">🎙️</span> {item.language}
                    </span>
                    <span className="voice-chat-time">{item.timestamp}</span>
                  </div>
                  <span className="voice-chat-status-pill">{item.status}</span>
                </div>

                <div className="voice-chat-user-speech">
                  <span className="voice-chat-user-icon" aria-hidden="true">🗣️</span>
                  <p className="voice-chat-user-text">"{item.userSpeech}"</p>
                </div>

                <div className="voice-chat-system-response">
                  <span className="voice-chat-bot-icon" aria-hidden="true">🤖</span>
                  <p className="voice-chat-system-text">{item.systemAction}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {activeDraft ? (
        <ReviewCard
          draft={activeDraft}
          fields={fields}
          transcript={pipeline?.transcript}
          busy={busy}
          autoConfirmEligible={autoConfirmEligible}
          onAutoConfirmToggle={setAutoConfirmEligible}
          onValueChange={handleValueChange}
          onReject={handleReject}
          onSubmit={handleSubmitDraft}
        />
      ) : null}

      {lastCommit ? (
        <div style={{ marginTop: '24px' }}>
          <CommitSummary
            commit={lastCommit}
            onUndo={handleUndo}
            busy={busy}
            onRecordNext={() => {
              setText('');
              setError(null);
            }}
            onViewDeliveries={onOpenDeliveries}
          />
        </div>
      ) : null}
    </section>
  );
}
