import type { Order, OrderItemSpec } from '../types/api';

export const DEMO_ORDERS: Order[] = [
  {
    id: 'ord-001',
    orderNumber: 1,
    customerName: 'Rahul Sharma (Sharma Kirana Store)',
    priority: 'high',
    paymentStatus: 'paid',
    status: 'pending',
    deliveryDate: 'Tomorrow, 11:00 AM',
    items: [
      { name: 'Gemini Sunflower Oil (1L Pouch)', quantity: '20', unit: 'packets' },
      { name: 'Madhur Crystal Sugar (50kg)', quantity: '5', unit: 'bags' },
    ],
  },
  {
    id: 'ord-002',
    orderNumber: 2,
    customerName: 'Verma Provision Store',
    priority: 'medium',
    paymentStatus: 'cod',
    status: 'confirmed',
    deliveryDate: 'Tomorrow, 04:00 PM',
    items: [
      { name: 'Fortune Mustard Oil (1L Bottle)', quantity: '10', unit: 'bottles' },
      { name: 'India Gate Basmati Rice (25kg)', quantity: '15', unit: 'bags' },
    ],
  },
  {
    id: 'ord-003',
    orderNumber: 3,
    customerName: 'Gupta Wholesale Traders',
    priority: 'high',
    paymentStatus: 'paid',
    status: 'pending',
    deliveryDate: '30 Nov 2026, 10:00 AM',
    items: [
      { name: 'Gemini Sunflower Oil (5L Can)', quantity: '50', unit: 'cans' },
    ],
  },
  {
    id: 'ord-004',
    orderNumber: 4,
    customerName: 'Jai Hind Supermarket',
    priority: 'low',
    paymentStatus: 'paid',
    status: 'confirmed',
    deliveryDate: '29 Nov 2026, 02:00 PM',
    items: [
      { name: 'Aashirvaad Chakki Atta (10kg)', quantity: '8', unit: 'bags' },
      { name: 'Tata Salt (1kg)', quantity: '25', unit: 'packets' },
    ],
  },
  {
    id: 'ord-005',
    orderNumber: 5,
    customerName: 'Krishna General Store',
    priority: 'medium',
    paymentStatus: 'cod',
    status: 'pending',
    deliveryDate: '01 Dec 2026, 11:30 AM',
    items: [
      { name: 'Saffola Gold Blended Oil (1L)', quantity: '30', unit: 'packets' },
      { name: 'Fortune Sunflower Oil (1L)', quantity: '20', unit: 'packets' },
    ],
  },
];

/**
 * Formats order items cleanly into human-readable text.
 */
export function formatOrderItems(items?: OrderItemSpec[] | unknown): string {
  if (!items) return '—';
  if (Array.isArray(items)) {
    if (items.length === 0) return '—';
    return items
      .map((item) => {
        if (typeof item === 'string') return item;
        const qty = item.quantity ? `${item.quantity} ` : '';
        const unit = item.unit ? `${item.unit} ` : '';
        const name = item.name ?? item.productId ?? 'Item';
        return `${qty}${unit}${name}`.trim();
      })
      .join(', ');
  }
  return String(items);
}

/**
 * Enriches order list with human-friendly numbering (Order #1, Order #2...),
 * priority flags, and payment statuses (Paid vs Cash on Delivery).
 * Falls back to DEMO_ORDERS when the backend has not returned any orders.
 */
export function enrichOrders(backendOrders: Order[]): Order[] {
  const list = backendOrders.length > 0 ? [...backendOrders] : [...DEMO_ORDERS];

  return list.map((order, index) => {
    const orderNumber = order.orderNumber ?? (index + 1);
    let priority = order.priority;
    if (!priority) {
      priority = index % 3 === 0 ? 'high' : index % 2 === 0 ? 'medium' : 'low';
    }
    let paymentStatus = order.paymentStatus;
    if (!paymentStatus) {
      paymentStatus = index % 2 === 0 ? 'paid' : 'cod';
    }
    return {
      ...order,
      orderNumber,
      priority,
      paymentStatus,
    };
  });
}
