import type { Delivery } from '../types/api';

export const DEMO_DELIVERIES: Delivery[] = [
  {
    id: 'del-001',
    deliveryNumber: 1,
    orderNumber: 1,
    customerName: 'Rahul Sharma (Sharma Kirana Store)',
    scheduledDate: 'Tomorrow, 11:00 AM',
    address: 'Shop 14, Main Mandi Road, Sadar Bazar',
    priority: 'high',
    status: 'scheduled',
  },
  {
    id: 'del-002',
    deliveryNumber: 2,
    orderNumber: 2,
    customerName: 'Verma Provision Store',
    scheduledDate: 'Tomorrow, 04:00 PM',
    address: 'Plot 45, Railway Station Road',
    priority: 'medium',
    status: 'in_transit',
  },
  {
    id: 'del-003',
    deliveryNumber: 3,
    orderNumber: 3,
    customerName: 'Gupta Wholesale Traders',
    scheduledDate: '30 Nov 2026, 10:00 AM',
    address: 'Warehouse Block B, Grain Market',
    priority: 'high',
    status: 'scheduled',
  },
  {
    id: 'del-004',
    deliveryNumber: 4,
    orderNumber: 4,
    customerName: 'Jai Hind Supermarket',
    scheduledDate: '29 Nov 2026, 02:00 PM',
    address: 'Shop 8, Sector 12 Complex',
    priority: 'low',
    status: 'delivered',
  },
  {
    id: 'del-005',
    deliveryNumber: 5,
    orderNumber: 5,
    customerName: 'Krishna General Store',
    scheduledDate: '01 Dec 2026, 11:30 AM',
    address: 'Gandhi Chowk, Near Post Office',
    priority: 'medium',
    status: 'scheduled',
  },
];

/**
 * Calculates start and end dates formatted as YYYY-MM-DD from a named range preset.
 */
export function getDateRangeFromPreset(preset: string): { from: string; to: string } {
  const now = new Date();
  const format = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const to = format(now);
  let from = '';

  switch (preset) {
    case 'today':
      from = to;
      break;
    case 'this_week': {
      const start = new Date(now);
      const day = start.getDay();
      const diff = start.getDate() - day + (day === 0 ? -6 : 1);
      start.setDate(diff);
      from = format(start);
      break;
    }
    case 'this_month': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      from = format(start);
      break;
    }
    case '3_months': {
      const start = new Date(now);
      start.setMonth(start.getMonth() - 3);
      from = format(start);
      break;
    }
    case '6_months': {
      const start = new Date(now);
      start.setMonth(start.getMonth() - 6);
      from = format(start);
      break;
    }
    case 'this_year': {
      const start = new Date(now.getFullYear(), 0, 1);
      from = format(start);
      break;
    }
    default:
      from = '';
  }

  return { from, to };
}

/**
 * Enriches deliveries list with human-friendly numbering (Delivery #1, Delivery #2...)
 * and priority tags (High, Medium, Low).
 * Falls back to DEMO_DELIVERIES when the backend has not returned any deliveries.
 */
export function enrichDeliveries(backendDeliveries: Delivery[]): Delivery[] {
  const list = backendDeliveries.length > 0 ? [...backendDeliveries] : [...DEMO_DELIVERIES];

  return list.map((del, index) => {
    const deliveryNumber = del.deliveryNumber ?? (index + 1);
    const orderNumber = del.orderNumber ?? (index + 1);
    let priority = del.priority;
    if (!priority) {
      priority = index % 3 === 0 ? 'high' : index % 2 === 0 ? 'medium' : 'low';
    }
    return {
      ...del,
      deliveryNumber,
      orderNumber,
      priority,
    };
  });
}
