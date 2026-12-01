import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import * as api from '../services/api';
import { errorMessage, isBackendUnavailable } from '../utils/errors';
import { enrichDeliveries, getDateRangeFromPreset } from '../utils/deliveries';

export function DeliveriesScreen() {
  const { cache, setCache } = useApp();
  const [rangePreset, setRangePreset] = useState('this_week');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const params: { from?: string; to?: string } = {};
    if (from) params.from = from;
    if (to) params.to = to;
    api
      .getDeliveries(params)
      .then((rows) => {
        if (active) setCache('deliveries', rows);
      })
      .catch((cause: unknown) => {
        if (active && !isBackendUnavailable(cause)) setError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [from, to, setCache]);

  function handlePresetChange(preset: string) {
    setRangePreset(preset);
    if (preset !== 'custom') {
      const { from: newFrom, to: newTo } = getDateRangeFromPreset(preset);
      setFrom(newFrom);
      setTo(newTo);
    }
  }

  const rows = enrichDeliveries(cache.deliveries ?? []);

  return (
    <section className="screen" aria-labelledby="deliveries-heading">
      <div className="section-heading section-heading--row">
        <div>
          <h2 id="deliveries-heading">Deliveries</h2>
          <p className="muted">Track scheduled dispatches, their priorities and status.</p>
        </div>
        <div className="heading-actions">
          <label className="filter-field">
            <span>Filter</span>
            <select
              value={rangePreset}
              onChange={(event) => handlePresetChange(event.target.value)}
              aria-label="Filter deliveries by date"
            >
              <option value="today">Today</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="3_months">3 Months</option>
              <option value="6_months">6 Months</option>
              <option value="this_year">This Year</option>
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
      <div className="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>Delivery No.</th>
              <th>Customer</th>
              <th>Order</th>
              <th>Scheduled</th>
              <th>Priority</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty-row">
                  {loading ? 'Loading deliveries…' : 'No deliveries found.'}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.deliveryNumber ?? row.id}</strong>
                  </td>
                  <td>
                    <div>{row.customerName ?? row.customerId ?? '—'}</div>
                    {row.address ? (
                      <small className="muted" style={{ display: 'block', fontSize: '0.78rem' }}>
                        📍 {row.address}
                      </small>
                    ) : null}
                  </td>
                  <td>
                    <span>Order {row.orderNumber ?? row.orderId ?? '—'}</span>
                  </td>
                  <td>{row.scheduledDate ?? row.scheduledTime ?? '—'}</td>
                  <td>
                    <span className={`priority-badge priority-badge--${(row.priority ?? 'medium').toLowerCase()}`}>
                      {(row.priority ?? 'Medium').charAt(0).toUpperCase() + (row.priority ?? 'Medium').slice(1)}
                    </span>
                  </td>
                  <td>
                    <span className={`tag tag--status-${(row.status ?? 'scheduled').toLowerCase()}`}>
                      {row.status === 'in_transit' ? 'In Transit' : row.status ?? '—'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
