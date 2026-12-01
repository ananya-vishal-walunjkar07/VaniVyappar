import { z } from 'zod';
import Decimal from 'decimal.js';

/** Draft schemas permit null (unresolved) fields; commit rejects any unresolved action. */
const nullableId = z.string().nullable();
const decimalString = z.string().refine((v) => {
  try {
    return new Decimal(v).isFinite();
  } catch {
    return false;
  }
}, 'must be a decimal string').nullable();

const needsCheck = z.array(z.string()).default([]);
const line = z.object({
  productId: nullableId,
  quantityBase: decimalString,
  unit: z.string().nullable(),
  needsCheck,
}).strict();

const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('add_stock'), productId: nullableId, quantityBase: decimalString, unit: z.string().nullable(), needsCheck }).strict(),
  z.object({ type: z.literal('create_order'), customerId: nullableId, items: z.array(line).default([]), deliveryDate: z.string().nullable().default(null), deliveryTime: z.string().nullable().default(null), deliveryWindowEnd: z.string().nullable().default(null), needsCheck }).strict(),
  z.object({ type: z.literal('cancel_order'), orderId: nullableId, needsCheck }).strict(),
  z.object({ type: z.literal('create_delivery'), orderId: nullableId, scheduledFor: z.string().nullable(), windowEnd: z.string().nullable().default(null), notes: z.string().nullable().default(null), needsCheck }).strict(),
  z.object({ type: z.literal('mark_delivery_done'), deliveryId: nullableId, quantities: z.record(decimalString).default({}), needsCheck }).strict(),
  z.object({ type: z.literal('mark_delivery_missed'), deliveryId: nullableId, needsCheck }).strict(),
  z.object({ type: z.literal('check_stock'), productId: nullableId, needsCheck }).strict(),
  z.object({ type: z.literal('list_orders'), status: z.string().nullable().default(null), customerId: nullableId.default(null), needsCheck }).strict(),
  z.object({ type: z.literal('list_deliveries'), dateFrom: z.string().nullable().default(null), dateTo: z.string().nullable().default(null), needsCheck }).strict(),
]);

export const pendingPayloadSchema = z.object({
  actions: z.array(action).default([]),
  language: z.string().default('en'),
  notes: z.string().nullable().default(null),
}).strict();

export const textRequestSchema = z.object({
  text: z.string().min(1, 'text is required'),
  mode: z.enum(['short', 'large']).default('large'),
  languageHint: z.string().default('hi_en'),
  autoConfirmEligible: z.boolean().default(false),
}).strict();

export const loginSchema = z.object({
  phone: z.string().optional(),
  email: z.string().optional(),
  identifier: z.string().optional(),
  pin: z.string(),
}).strict();
export const registerSchema = z.object({
  fullName: z.string().trim().min(1, 'name is required'),
  shopName: z.string().trim().min(1, 'shop name is required'),
  shopType: z.string().trim().optional().default(''),
  email: z.string().trim().email('valid email is required').optional().or(z.literal('')),
  phone: z.string().trim().regex(/^\d{6,15}$/u, 'valid phone number is required'),
  pin: z.string().trim().regex(/^\d{4,6}$/u, 'PIN must be 4-6 digits'),
}).strict();
export const refreshSchema = z.object({ refreshToken: z.string() }).strict();

export const pendingPatchSchema = z.object({
  expectedVersion: z.number().int().min(1),
  payload: pendingPayloadSchema,
  summary: z.string().nullable().optional(),
}).strict();

export const importOptionsSchema = z.object({
  dryRun: z.boolean().default(false),
}).partial();

/** Fields that must be resolved before an action may be committed. */
export function unresolvedFields(actionSpec) {
  const missing = [];
  const need = (key, value) => {
    if (value === null || value === undefined || value === '') missing.push(key);
  };
  switch (actionSpec.type) {
    case 'add_stock':
      need('productId', actionSpec.productId);
      need('quantityBase', actionSpec.quantityBase);
      need('unit', actionSpec.unit);
      break;
    case 'create_order':
      need('customerId', actionSpec.customerId);
      actionSpec.items.forEach((item, i) => {
        need(`items[${i}].productId`, item.productId);
        need(`items[${i}].quantityBase`, item.quantityBase);
      });
      break;
    case 'cancel_order':
      need('orderId', actionSpec.orderId);
      break;
    case 'create_delivery':
      need('orderId', actionSpec.orderId);
      need('scheduledFor', actionSpec.scheduledFor);
      break;
    case 'mark_delivery_done':
      need('deliveryId', actionSpec.deliveryId);
      break;
    case 'mark_delivery_missed':
      need('deliveryId', actionSpec.deliveryId);
      break;
    case 'check_stock':
      need('productId', actionSpec.productId);
      break;
    default:
      break;
  }
  return missing;
}
