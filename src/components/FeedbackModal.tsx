'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bug, Check, MessageSquarePlus, Send, X } from 'lucide-react';

interface FeedbackModalProps {
  toolId?: string;
  toolName?: string;
  triggerLabel?: string;
}

type IssueCategory = 'bug' | 'output-quality' | 'mobile-touch' | 'feature';

export function FeedbackModal({
  toolId = 'workspace',
  toolName = 'AJN BUZZ IMAGE',
  triggerLabel = 'Report a bug or feedback',
}: FeedbackModalProps) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<IssueCategory>('bug');
  const [details, setDetails] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receiptId, setReceiptId] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const trimmed = details.trim();
    if (trimmed.length < 10) {
      setError('Please describe the issue or suggestion in at least 10 characters.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address or leave it blank.');
      return;
    }

    const viewport =
      typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown';

    setSubmitting(true);
    setError('');
    let serverId = `fb-${Date.now()}`;

    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolId,
          category,
          details: trimmed,
          email: email.trim() || undefined,
          viewport,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        id?: string;
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error || 'Could not submit your feedback right now. Please try again.');
        setSubmitting(false);
        return;
      }
      if (payload.id) serverId = payload.id;
    } catch {
      // Allow graceful local receipt fallback if offline
    }

    const report = {
      id: serverId,
      toolId,
      toolName,
      category,
      details: trimmed,
      email: email.trim() || undefined,
      viewport,
      dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      createdAt: new Date().toISOString(),
    };

    try {
      const existing = JSON.parse(localStorage.getItem('ajn-buzz-image:feedback-log:v1') || '[]');
      const next = [report, ...(Array.isArray(existing) ? existing : [])].slice(0, 20);
      localStorage.setItem('ajn-buzz-image:feedback-log:v1', JSON.stringify(next));
    } catch {
      // Local receipt is optional
    }

    setReceiptId(serverId);
    setSubmitting(false);
    setSubmitted(true);
  }

  function resetAndClose() {
    setOpen(false);
    setSubmitted(false);
    setSubmitting(false);
    setReceiptId('');
    setDetails('');
    setError('');
  }

  return (
    <>
      <button
        type="button"
        className="feedback-trigger-btn"
        onClick={() => {
          setSubmitted(false);
          setError('');
          setOpen(true);
        }}
      >
        <Bug size={14} />
        <span>{triggerLabel}</span>
      </button>

      {open ? (
        <div
          className="ajn-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-modal-title"
          onClick={e => {
            if (e.target === e.currentTarget) resetAndClose();
          }}
        >
          <div className="ajn-modal-card">
            <div className="ajn-modal-head">
              <div>
                <span className="eyebrow">Direct support &amp; diagnostics</span>
                <h3 id="feedback-modal-title">Report an issue with {toolName}</h3>
              </div>
              <button
                type="button"
                className="icon-button compact"
                onClick={resetAndClose}
                aria-label="Close feedback dialog"
              >
                <X size={18} />
              </button>
            </div>

            {submitted ? (
              <div className="ajn-modal-success">
                <div className="ajn-modal-success-icon">
                  <Check size={22} />
                </div>
                <h4>Feedback recorded</h4>
                <p>
                  Thank you for helping improve {toolName}. Your note{receiptId ? ` (Ref: ${receiptId})` : ''} has been logged with non-personal viewport details (zero images were attached). For direct replies, you can also send your report via our{' '}
                  <Link href="/contact" onClick={resetAndClose}>
                    Contact page
                  </Link>
                  .
                </p>
                <div className="ajn-modal-actions">
                  <a
                    className="btn compact"
                    href={`mailto:support@ajn.buzz?subject=${encodeURIComponent(`[AJN BUZZ] ${category}: ${toolName}`)}&body=${encodeURIComponent(`Tool: ${toolName} (${toolId})\nCategory: ${category}\n\n${details.trim()}`)}`}
                  >
                    <Send size={14} /> Open in email app
                  </a>
                  <button type="button" className="btn primary compact" onClick={resetAndClose}>
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="ajn-modal-form" noValidate>
                <div className="field">
                  <label>Issue type</label>
                  <div className="feedback-type-grid" role="radiogroup" aria-label="Feedback category">
                    {(
                      [
                        ['bug', 'Bug / Error'],
                        ['output-quality', 'Size / Quality'],
                        ['mobile-touch', 'Mobile / Touch'],
                        ['feature', 'Suggestion'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={category === key}
                        className={`feedback-type-btn ${category === key ? 'active' : ''}`}
                        onClick={() => setCategory(key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="feedback-details">What happened?</label>
                  <textarea
                    id="feedback-details"
                    rows={4}
                    value={details}
                    onChange={e => setDetails(e.target.value)}
                    placeholder="Example: When compressing a 4 MB PNG to 50 KB on mobile Safari, the slider felt slow..."
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="feedback-email">Email for follow-up (optional)</label>
                  <input
                    id="feedback-email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>

                <p className="small muted" style={{ margin: 0 }}>
                  Privacy note: Your images stay strictly on your device and are never included in bug reports.
                </p>

                {error ? (
                  <div className="error" role="alert">
                    {error}
                  </div>
                ) : null}

                <div className="ajn-modal-actions">
                  <button type="button" className="btn compact" onClick={resetAndClose}>
                    Cancel
                  </button>
                  <button type="submit" className="btn primary compact" disabled={submitting}>
                    <MessageSquarePlus size={15} /> {submitting ? 'Submitting…' : 'Submit report'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
