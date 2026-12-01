import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import * as api from '../services/api';
import type { CommitOut } from '../types/api';
import { errorMessage, isBackendUnavailable } from '../utils/errors';
import { CommitSummary, SAMPLE_INVOICE, SAMPLE_INVOICE_2 } from '../components/CommitSummary';
import { DEMO_COMMITS } from './ActivityScreen';
import fakeUpiQr from '../assets/fake-upi-qr.png';

interface BillingScreenProps {
  onOpenVoice: () => void;
  onOpenDeliveries: () => void;
}

export function BillingScreen({ onOpenVoice, onOpenDeliveries }: BillingScreenProps) {
  const { cache, setCache } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [undoing, setUndoing] = useState<string | null>(null);
  const [showCommits, setShowCommits] = useState(false);
  const [activeReceiptTab, setActiveReceiptTab] = useState<'both' | 'sunita' | 'rajesh'>('both');
  const [showQrModal, setShowQrModal] = useState(false);

  useEffect(() => {
    let active = true;
    api.listCommits(50)
      .then((commits) => {
        if (!active) return;
        setCache('commits', commits);
      })
      .catch((cause: unknown) => {
        if (active && !isBackendUnavailable(cause)) setError(errorMessage(cause));
      });
    return () => {
      active = false;
    };
  }, [setCache]);

  async function handleUndo(commit: CommitOut) {
    setUndoing(commit.id);
    setError(null);
    try {
      const result = await api.undoCommit(commit.id);
      const previous = cache.commits ?? [];
      setCache(
        'commits',
        previous.map((item) => (item.id === result.commit.id ? result.commit : item)),
      );
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setUndoing(null);
    }
  }

  const commits = cache.commits ?? [];

  return (
    <section className="screen screen--billing" aria-labelledby="billing-heading">
      <div className="section-heading section-heading--row">
        <div>
          <h2 id="billing-heading">Billing &amp; Invoices</h2>
          <p className="muted">Store invoices, customer receipts, and commit audit history.</p>
        </div>

        <div className="heading-actions">
          <button
            type="button"
            className="button button--primary"
            onClick={onOpenVoice}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
          >
            <span>🎙️</span>
            <span>New Voice Bill</span>
          </button>
        </div>
      </div>

      {error ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}

      {/* Quick Billing Stats Banner */}
      <div className="activity-metrics-grid" style={{ marginBottom: '20px' }}>
        <div className="activity-metric-card">
          <div className="activity-metric-top">
            <span className="activity-metric-title">Today's Billing</span>
            <div className="activity-metric-icon activity-metric-icon--sales" aria-hidden="true">
              ₹
            </div>
          </div>
          <div className="activity-metric-value activity-metric-value--sales">₹936</div>
          <div className="activity-metric-sub activity-metric-sub--sales">2 invoices recorded</div>
        </div>

        <div className="activity-metric-card">
          <div className="activity-metric-top">
            <span className="activity-metric-title">Cash on Delivery</span>
            <div className="activity-metric-icon activity-metric-icon--orders" aria-hidden="true">
              💵
            </div>
          </div>
          <div className="activity-metric-value">₹306</div>
          <div className="activity-metric-sub activity-metric-sub--orders">1 bill pending collection</div>
        </div>

        <div className="activity-metric-card activity-metric-card--upi">
          <div className="activity-metric-top">
            <span className="activity-metric-title">Online / UPI Paid</span>
            <button
              type="button"
              className="activity-metric-qr-wrapper"
              onClick={() => setShowQrModal(true)}
              title="Click to view Store UPI QR code"
              aria-label="View UPI QR Code"
            >
              <img
                src={fakeUpiQr}
                alt="Store UPI QR Code"
                className="activity-metric-qr-img"
              />
            </button>
          </div>
          <div className="activity-metric-value">₹630</div>
          <div className="activity-metric-sub activity-metric-sub--deliveries" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>1 bill verified via GPay</span>
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="upi-qr-badge-btn"
              title="Click to view full UPI QR"
            >
              QR 🔍
            </button>
          </div>
        </div>

        <div className="activity-metric-card">
          <div className="activity-metric-top">
            <span className="activity-metric-title">Total Receipts</span>
            <div className="activity-metric-icon activity-metric-icon--alerts" aria-hidden="true">
              📋
            </div>
          </div>
          <div className="activity-metric-value">2</div>
          <div className="activity-metric-sub activity-metric-sub--alerts">All items dispatched</div>
        </div>
      </div>

      {/* Receipts Section */}
      <section className="panel panel--customer-receipts" aria-labelledby="receipts-heading">
        <div className="section-heading--row" style={{ marginBottom: '14px' }}>
          <div>
            <h3 id="receipts-heading" style={{ margin: 0 }}>Customer Receipts ({activeReceiptTab === 'both' ? '2' : '1'})</h3>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>
              Print thermal slips, share PDFs on WhatsApp, or view delivery tracking.
            </p>
          </div>

          <div className="control-box-group" role="group" aria-label="Receipt Filter">
            <button
              type="button"
              className={`control-box-btn ${activeReceiptTab === 'both' ? 'control-box-btn--active' : ''}`}
              onClick={() => setActiveReceiptTab('both')}
            >
              All Receipts (2)
            </button>
            <button
              type="button"
              className={`control-box-btn ${activeReceiptTab === 'sunita' ? 'control-box-btn--active' : ''}`}
              onClick={() => setActiveReceiptTab('sunita')}
            >
              001 (Sunita Sharma · ₹306)
            </button>
            <button
              type="button"
              className={`control-box-btn ${activeReceiptTab === 'rajesh' ? 'control-box-btn--active' : ''}`}
              onClick={() => setActiveReceiptTab('rajesh')}
            >
              002 (Rajesh Verma · ₹630)
            </button>
          </div>
        </div>

        {/* Receipt 1: Sunita Sharma */}
        {(activeReceiptTab === 'both' || activeReceiptTab === 'sunita') && (
          <div style={{ marginBottom: activeReceiptTab === 'both' ? '32px' : '0' }}>
            <CommitSummary
              commit={
                commits[0] ?? {
                  id: 'cmt-sample-001',
                  businessId: 'bus-001',
                  status: 'active',
                  summary: 'Order for Smt. Sunita Sharma confirmed (₹306 Cash on Delivery)',
                }
              }
              invoice={SAMPLE_INVOICE}
              onRecordNext={onOpenVoice}
              onViewDeliveries={onOpenDeliveries}
              onUndo={commits.length > 0 ? () => void handleUndo(commits[0]) : undefined}
              busy={undoing === (commits[0]?.id ?? '')}
            />
          </div>
        )}

        {/* Receipt 2: Rajesh Verma (The newly added receipt) */}
        {(activeReceiptTab === 'both' || activeReceiptTab === 'rajesh') && (
          <div>
            <CommitSummary
              commit={{
                id: 'cmt-sample-002',
                businessId: 'bus-001',
                status: 'active',
                summary: 'Order for Shri Rajesh Verma confirmed (₹630 UPI Paid)',
              }}
              invoice={SAMPLE_INVOICE_2}
              onRecordNext={onOpenVoice}
              onViewDeliveries={onOpenDeliveries}
              onUndo={commits.length > 1 ? () => void handleUndo(commits[1]) : undefined}
              busy={undoing === (commits[1]?.id ?? '')}
            />
          </div>
        )}
      </section>

      {/* Commits Section */}
      <section className="panel" aria-labelledby="commits-heading" style={{ marginTop: '24px' }}>
        <h3 id="commits-heading">Commits History</h3>
        <p className="muted" style={{ margin: '4px 0 10px', fontSize: '0.88rem' }}>
          Immutable ledger of voice operations, stock writes, and delivery updates.
        </p>

        <button
          type="button"
          className="button button--outline"
          onClick={() => setShowCommits((prev) => !prev)}
          style={{
            margin: '8px 0 14px 0',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.88rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
          aria-expanded={showCommits}
        >
          <span>{showCommits ? 'Hide commits' : 'Click to view commits'}</span>
          <span aria-hidden="true">{showCommits ? '▲' : '▼'}</span>
        </button>

        {showCommits && (
          <ul className="list">
            {(commits.length > 0 ? commits : DEMO_COMMITS).map((commit) => {
              const undone = Boolean(commit.undoneAt || commit.status === 'undone');
              return (
                <li key={commit.id}>
                  <div>
                    <span className="mono">{commit.id}</span>
                    <p className="muted">{commit.summary ?? 'No summary'}</p>
                    <p className="muted">
                      {commit.actor ?? 'unknown actor'} · {commit.createdAt ?? 'unknown time'}
                    </p>
                  </div>
                  <div className="list-actions">
                    <span className={`tag${undone ? '' : ' tag--ok'}`}>
                      {undone ? 'undone' : (commit.status ?? 'applied')}
                    </span>
                    {!undone ? (
                      <button
                        type="button"
                        className="button button--ghost"
                        onClick={() => void handleUndo(commit)}
                        disabled={undoing === commit.id}
                      >
                        {undoing === commit.id ? 'Undoing…' : 'Undo'}
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* UPI QR Code Preview Modal */}
      {showQrModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-modal-title"
          className="qr-modal-overlay"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="qr-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="qr-modal-header">
              <div>
                <span className="qr-modal-badge">
                  BHIM UPI Merchant QR
                </span>
                <h4 id="qr-modal-title" style={{ margin: '2px 0 0', fontSize: '1.1rem', color: '#111827' }}>
                  Shri Ganesh Kirana
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="qr-modal-close-btn"
                aria-label="Close QR Modal"
              >
                ✕
              </button>
            </div>

            <div className="qr-modal-img-container">
              <img
                src={fakeUpiQr}
                alt="Store UPI QR Code"
                className="qr-modal-large-img"
              />
            </div>

            <div className="qr-modal-details">
              <p style={{ margin: '0 0 6px', fontWeight: 600, fontSize: '0.95rem', color: '#1f2937' }}>
                UPI ID: <span style={{ fontFamily: 'monospace', color: '#15803d', fontWeight: 700 }}>ganeshkirana@okhdfcbank</span>
              </p>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.8rem', color: '#4b5563', margin: '8px 0 16px' }}>
                <span>Accepted via:</span>
                <span className="qr-app-pill">GPay</span>
                <span className="qr-app-pill">PhonePe</span>
                <span className="qr-app-pill">Paytm</span>
                <span className="qr-app-pill">BHIM</span>
              </div>
            </div>

            <button
              type="button"
              className="button button--primary"
              style={{ width: '100%', padding: '10px' }}
              onClick={() => setShowQrModal(false)}
            >
              Close QR Preview
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
