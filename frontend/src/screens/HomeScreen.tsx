import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import * as api from '../services/api';
import type { DailySummary } from '../types/api';
import { errorMessage, isBackendUnavailable } from '../utils/errors';
import { formatDateDDMMYY } from '../utils/format';
import { getDateRangeFromPreset } from '../utils/deliveries';

interface HomeScreenProps {
  onOpenVoice: () => void;
  onOpenBilling: () => void;
}

export function HomeScreen({ onOpenVoice, onOpenBilling }: HomeScreenProps) {
  const { cache, setCache, drafts, setDrafts } = useApp();
  const [rangePreset, setRangePreset] = useState('today');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    void Promise.all([
      api.listPending('pending'),
      api.getDailySummary(today),
    ])
      .then(([pending, summary]) => {
        if (!active) return;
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

  const summary: DailySummary | null = cache.daily;

  function getStats() {
    if (rangePreset === 'today') {
      const dateLabel = summary?.date ? formatDateDDMMYY(summary.date) : '29/11/26';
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
    if (rangePreset === 'this_week') {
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
    if (rangePreset === 'this_month') {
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
    if (rangePreset === 'custom') {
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

  const stats = getStats();

  return (
    <section className="screen screen--home" aria-labelledby="home-heading">
      <div className="section-heading section-heading--row">
        <div>
          <h2 id="home-heading">Store Overview</h2>
          <p className="muted">Store performance, daily metrics and pending operations.</p>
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

      {/* 1. Daily Summary Panel (Directly below heading, matching user screenshot) */}
      <section className="panel home-summary-panel" aria-label="Daily summary">
        <h3 className="home-panel-title">{stats.title}</h3>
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
                  <polygon points="16 8 20 8 23 11 23 16 16 16 8" />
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

      {/* 2. Pending Review Panel (Full-width, rectangular matching 4 KPI cards length) */}
      <section className="panel pending-review-panel" aria-labelledby="pending-heading">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h3 id="pending-heading" className="home-panel-title" style={{ margin: 0, fontSize: '1.14rem' }}>
              Pending review ({drafts.length})
            </h3>
            <p className="home-panel-subtitle" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>
              AI-transcribed orders and stock adjustments waiting for merchant verification.
            </p>
          </div>
          {drafts.length > 0 ? (
            <span className="pending-badge-action-needed">
              {drafts.length} Action{drafts.length > 1 ? 's' : ''} Needed
            </span>
          ) : (
            <span className="pending-badge-caught-up">
              ✓ All Caught Up
            </span>
          )}
        </div>

        {drafts.length === 0 ? (
          <div className="pending-empty-state">
            <div className="pending-empty-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div>
              <p className="pending-empty-title">No drafts waiting for review.</p>
              <p className="pending-empty-desc">
                When you record voice commands in Voice Assistant, pending draft orders and stock changes will appear here for verification.
              </p>
            </div>
          </div>
        ) : (
          <ul className="list" style={{ marginTop: '12px', width: '100%' }}>
            {drafts.map((draft) => (
              <li key={draft.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#ffffff', border: '1px solid #d5e3dc', boxShadow: '0 2px 6px rgba(0,0,0,0.06)', borderRadius: '12px', marginBottom: '8px' }}>
                <div>
                  <strong style={{ display: 'block', color: '#17251f', fontSize: '0.98rem' }}>{draft.summary ?? 'Untitled draft'}</strong>
                  <span className="muted" style={{ fontSize: '0.8rem' }}>Version v{draft.version}</span>
                </div>
                <button type="button" className="button button--outline" onClick={onOpenVoice}>
                  Review in Voice Assistant →
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. Down: Voice & Billing Quick Operations (Organized & Beautiful 2-Card Grid) */}
      <section className="panel home-quick-ops-panel" aria-labelledby="quick-ops-heading">
        <div style={{ marginBottom: '10px' }}>
          <h3 id="quick-ops-heading" className="home-panel-title" style={{ margin: 0, fontSize: '1.14rem' }}>Quick Operations</h3>
          <p className="home-panel-subtitle" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>
            Start a hands-free voice register operation or manage invoices and receipts.
          </p>
        </div>

        <div className="home-quick-actions-grid">
          {/* Card 1: Voice Assistant */}
          <button
            type="button"
            className="quick-op-card quick-op-card--voice"
            onClick={onOpenVoice}
            aria-label="Speak Order or Stock"
          >
            <div className="quick-op-card-top">
              <div className="quick-op-badge">VOICE-FIRST REGISTER</div>
              <div className="quick-op-icon quick-op-icon--voice" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="22" />
                </svg>
              </div>
            </div>
            <strong className="quick-op-title">Voice Assistant</strong>
            <p className="quick-op-desc">
              Speak natural voice orders, update product stock, and schedule deliveries in Hindi, Hinglish or English.
            </p>
            <div className="quick-op-footer">
              <span className="quick-op-link-text">Speak Order or Stock</span>
              <span className="quick-op-arrow" aria-hidden="true">→</span>
            </div>
          </button>

          {/* Card 2: Billing & Invoices */}
          <button
            type="button"
            className="quick-op-card quick-op-card--billing"
            onClick={onOpenBilling}
            aria-label="View & Print Invoices"
          >
            <div className="quick-op-card-top">
              <div className="quick-op-badge quick-op-badge--billing">INVOICES &amp; AUDIT</div>
              <div className="quick-op-icon quick-op-icon--billing" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </div>
            </div>
            <strong className="quick-op-title">Billing &amp; Receipts</strong>
            <p className="quick-op-desc">
              View customer invoices, print thermal receipts, share instant bills on WhatsApp, and review commit logs.
            </p>
            <div className="quick-op-footer">
              <span className="quick-op-link-text">View &amp; Print Invoices</span>
              <span className="quick-op-arrow" aria-hidden="true">→</span>
            </div>
          </button>
        </div>
      </section>
    </section>
  );
}
