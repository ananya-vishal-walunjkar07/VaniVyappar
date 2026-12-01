import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import * as api from '../services/api';
import type { Order } from '../types/api';
import { errorMessage, isBackendUnavailable } from '../utils/errors';
import { enrichOrders, formatOrderItems } from '../utils/orders';

export function OrdersScreen() {
  const { cache, setCache } = useApp();
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getOrders(status === '' ? {} : { status })
      .then((rows) => {
        if (active) setCache('orders', rows);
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
  }, [status, setCache]);

  const allRows: Order[] = enrichOrders(cache.orders ?? []);
  const rows = status
    ? allRows.filter((r) => (r.status ?? '').toLowerCase() === status.toLowerCase())
    : allRows;

  return (
    <section className="screen" aria-labelledby="orders-heading">
      <div className="section-heading section-heading--row">
        <div>
          <h2 id="orders-heading">Orders</h2>
          <p className="muted">Track customer orders, delivery schedules, payment status, and priority.</p>
        </div>
        <label className="filter-field">
          <span>Status</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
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
              <th>Order No.</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Delivery date</th>
              <th>Payment</th>
              <th>Priority</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="empty-row">
                  {loading ? 'Loading orders…' : 'No orders found.'}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.orderNumber ?? row.id}</strong>
                  </td>
                  <td>{row.customerName ?? row.customerId ?? '—'}</td>
                  <td>{formatOrderItems(row.items)}</td>
                  <td>{row.deliveryDate ?? '—'}</td>
                  <td>
                    <span className={`payment-badge payment-badge--${(row.paymentStatus ?? 'cod').toLowerCase()}`}>
                      {row.paymentStatus === 'paid' ? 'Paid' : 'Cash on Delivery'}
                    </span>
                  </td>
                  <td>
                    <span className={`priority-badge priority-badge--${(row.priority ?? 'medium').toLowerCase()}`}>
                      {(row.priority ?? 'Medium').charAt(0).toUpperCase() + (row.priority ?? 'Medium').slice(1)}
                    </span>
                  </td>
                  <td>
                    <span className={`tag tag--status-${(row.status ?? 'pending').toLowerCase()}`}>
                      {row.status ?? '—'}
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
