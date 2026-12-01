import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import * as api from '../services/api';
import type { CommitOut, DailySummary } from '../types/api';
import { errorMessage, isBackendUnavailable } from '../utils/errors';
import { formatDateDDMMYY } from '../utils/format';
import { getDateRangeFromPreset } from '../utils/deliveries';
import { CommitSummary } from '../components/CommitSummary';

interface ActivityScreenProps {
  onOpenHome: () => void;
}

export const DUMMY_DAILY_SUMMARY: DailySummary = {
  date: '2026-11-29',
  orders: 18,
  deliveries: 14,
  stockMovements: 32,
  warnings: [],
};

export const DEMO_COMMITS: CommitOut[] = [
  {
    id: 'cmt-104',
    businessId: 'bus-001',
    status: 'active',
    summary: 'Order for Smt. Sunita Sharma confirmed (₹306 Cash on Delivery)',
    actor: 'Voice Operator (Shopkeeper)',
    createdAt: 'Today, 11:20 AM',
  },
  {
    id: 'cmt-103',
    businessId: 'bus-001',
    status: 'active',
    summary: 'Reserved 20 packets Gemini Sunflower Oil (1L Pouch)',
    actor: 'Voice Assistant Auto-commit',
    createdAt: 'Today, 10:45 AM',
  },
  {
    id: 'cmt-102',
    businessId: 'bus-001',
    status: 'active',
    summary: 'Stock update: +50 bags Madhur Pure Crystal Sugar (50kg)',
    actor: 'Inventory Inward Lead',
    createdAt: 'Today, 09:30 AM',
  },
  {
    id: 'cmt-101',
    businessId: 'bus-001',
    status: 'active',
    summary: 'Scheduled Delivery 1 for Sharma Kirana Store (Tomorrow, 11:00 AM)',
    actor: 'Dispatch Manager',
    createdAt: 'Today, 08:45 AM',
  },
];

function getActivityStats(
  preset: string,
  from: string,
  to: string,
  backendSummary: DailySummary | null,
) {
  if (preset === 'today') {
    const dateLabel = backendSummary?.date
      ? formatDateDDMMYY(backendSummary.date)
      : '29/11/26';
    return {
      title: `Daily summary · ${dateLabel}`,
      sales: '₹5,074',
      salesSub: '↑ 4 orders recorded',
      orders: 3,
      ordersSub: '1 pending dispatch',
      deliveries: 3,
      deliveriesSub: '1 out on route',
      alerts: 3,
      alertsSub: 'Immediate restock advised',
    };
  }

  if (preset === 'this_week') {
    return {
      title: 'Weekly summary · This Week',
      sales: '₹38,420',
      salesSub: '↑ 28 orders recorded',
      orders: 118,
      ordersSub: '14 pending dispatch',
      deliveries: 92,
      deliveriesSub: '21 out on route',
      alerts: 3,
      alertsSub: 'Immediate restock advised',
    };
  }

  if (preset === 'this_month') {
    return {
      title: 'Monthly summary · This Month',
      sales: '₹1,62,850',
      salesSub: '↑ 114 orders recorded',
      orders: 492,
      ordersSub: '38 pending dispatch',
      deliveries: 388,
      deliveriesSub: '45 out on route',
      alerts: 2,
      alertsSub: 'Immediate restock advised',
    };
  }

  if (preset === 'custom') {
    const fromLabel = from ? formatDateDDMMYY(from) : '';
    const toLabel = to ? formatDateDDMMYY(to) : '';
    const rangeLabel = fromLabel && toLabel ? `${fromLabel} – ${toLabel}` : 'Custom Range';
    return {
      title: `Summary · ${rangeLabel}`,
      sales: '₹24,680',
      salesSub: '↑ 18 orders recorded',
      orders: 64,
      ordersSub: '8 pending dispatch',
      deliveries: 52,
      deliveriesSub: '12 out on route',
      alerts: 3,
      alertsSub: 'Immediate restock advised',
    };
  }

  return {
    title: 'Daily summary · 29/11/26',
    sales: '₹5,074',
    salesSub: '↑ 4 orders recorded',
    orders: 3,
    ordersSub: '1 pending dispatch',
    deliveries: 3,
    deliveriesSub: '1 out on route',
    alerts: 3,
    alertsSub: 'Immediate restock advised',
  };
}

export function ActivityScreen({ onOpenHome }: ActivityScreenProps) {
  const { cache, setCache, drafts, setDrafts } = useApp();
  const [rangePreset, setRangePreset] = useState('today');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [undoing, setUndoing] = useState<string | null>(null);
  const [showCommits, setShowCommits] = useState(false);

  useEffect(() => {
    let active = true;
    // Business timezone is Asia/Kolkata (see ASSUMPTIONS.md).
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    void Promise.all([
      api.listCommits(50),
      api.listPending('pending'),
      api.getDailySummary(today),
    ])
      .then(([commits, pending, summary]) => {
        if (!active) return;
        setCache('commits', commits);
        setDrafts(pending);
        setCache('daily', summary);
      })
      .catch((cause: unknown) => {
        if (active && !isBackendUnavailable(cause)) setError(errorMessage(cause));
      });
    return () => {
      active = false;
    };
  }, [setCache, setDrafts]);

  function handlePresetChange(preset: string) {
    setRangePreset(preset);
    if (preset !== 'custom') {
      const { from: newFrom, to: newTo } = getDateRangeFromPreset(preset);
      setFrom(newFrom);
      setTo(newTo);
    }
  }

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
  const summary: DailySummary | null = cache.daily;
  const stats = getActivityStats(rangePreset, from, to, summary);

  return (
    <section className="screen" aria-labelledby="activity-heading">
      <div className="section-heading section-heading--row">
        <div>
          <h2 id="activity-heading">Activity &amp; Audit</h2>
          <p className="muted">Commits, undo history and pending drafts.</p>
        </div>
        <div className="heading-actions">
          <label className="filter-field">
            <span>Filter</span>
            <select
              value={rangePreset}
              onChange={(event) => handlePresetChange(event.target.value)}
              aria-label="Filter activity by date"
            >
              <option value="today">Today</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="custom">Custom Range</option>
            </select>
          </label>

          {rangePreset === 'custom' && (
            <>
              <label className="filter-field">
                <span>From</span>
                <input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  aria-label="From date"
                />
              </label>
              <label className="filter-field">
                <span>To</span>
                <input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  aria-label="To date"
                />
              </label>
            </>
          )}
        </div>
      </div>
      {error ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}

      <section className="panel" aria-label="Daily summary">
        <h3>{stats.title}</h3>
        <div className="activity-metrics-grid">
          {/* Card 1: Today's Sales */}
          <div className="activity-metric-card">
            <div className="activity-metric-top">
              <span className="activity-metric-title">
                {rangePreset === 'this_week'
                  ? "This Week's Sales"
                  : rangePreset === 'this_month'
                  ? "This Month's Sales"
                  : rangePreset === 'custom'
                  ? 'Total Sales'
                  : "Today's Sales"}
              </span>
              <div className="activity-metric-icon activity-metric-icon--sales" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                  <polyline points="17 6 23 6 23 12" />
                </svg>
              </div>
            </div>
            <div className="activity-metric-value activity-metric-value--sales">{stats.sales}</div>
            <div className="activity-metric-sub activity-metric-sub--sales">{stats.salesSub}</div>
          </div>

          {/* Card 2: Active Orders */}
          <div className="activity-metric-card">
            <div className="activity-metric-top">
              <span className="activity-metric-title">Active Orders</span>
              <div className="activity-metric-icon activity-metric-icon--orders" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              </div>
            </div>
            <div className="activity-metric-value">{stats.orders}</div>
            <div className="activity-metric-sub activity-metric-sub--orders">{stats.ordersSub}</div>
          </div>

          {/* Card 3: Pending Deliveries */}
          <div className="activity-metric-card">
            <div className="activity-metric-top">
              <span className="activity-metric-title">Pending Deliveries</span>
              <div className="activity-metric-icon activity-metric-icon--deliveries" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="1" y="3" width="15" height="13" rx="1" />
                  <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                  <circle cx="5.5" cy="18.5" r="2.5" />
                  <circle cx="18.5" cy="18.5" r="2.5" />
                </svg>
              </div>
            </div>
            <div className="activity-metric-value">{stats.deliveries}</div>
            <div className="activity-metric-sub activity-metric-sub--deliveries">{stats.deliveriesSub}</div>
          </div>

          {/* Card 4: Low Stock Alerts */}
          <div className="activity-metric-card">
            <div className="activity-metric-top">
              <span className="activity-metric-title">Low Stock Alerts</span>
              <div className="activity-metric-icon activity-metric-icon--alerts" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
            </div>
            <div className="activity-metric-value activity-metric-value--alerts">{stats.alerts}</div>
            <div className="activity-metric-sub activity-metric-sub--alerts">{stats.alertsSub}</div>
          </div>
        </div>

        {summary?.warnings && summary.warnings.length > 0 ? (
          <div className="warning-box" role="status" style={{ marginTop: '14px' }}>
            {summary.warnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
          </div>
        ) : null}
      </section>

      <section className="panel" aria-labelledby="pending-heading">
        <h3 id="pending-heading">Pending review ({drafts.length})</h3>
        {drafts.length === 0 ? (
          <p className="muted">No drafts waiting for review.</p>
        ) : (
          <ul className="list">
            {drafts.map((draft) => (
              <li key={draft.id}>
                <span>{draft.summary ?? 'Untitled draft'}</span>
                <span className="muted">v{draft.version}</span>
                <button type="button" className="button button--outline" onClick={onOpenHome}>
                  Review
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel" aria-labelledby="commits-heading">
        <h3 id="commits-heading">Commits</h3>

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
          <ul className="list" style={{ marginBottom: '18px' }}>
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

        {/* Latest committed order receipt */}
        <div style={{ marginTop: '20px' }}>
          <CommitSummary
            commit={
              commits[0] ?? {
                id: 'cmt-sample-001',
                businessId: 'bus-001',
                status: 'active',
                summary: 'Order for Smt. Sunita Sharma confirmed',
              }
            }
            onRecordNext={onOpenHome}
            onUndo={commits.length > 0 ? () => void handleUndo(commits[0]) : undefined}
            busy={undoing === (commits[0]?.id ?? '')}
          />
        </div>
      </section>
    </section>
  );
}
