/** Mongoose models. Every tenant-owned collection carries businessId; every query scopes by it. */
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

const { Schema, model } = mongoose;

const idString = { type: String, default: () => randomUUID() };
const decimalString = { type: String, default: '0' };
const nullableString = { type: String, default: null };

const baseOptions = { timestamps: true, versionKey: false };

function tenantSchema(definition) {
  const schema = new Schema(
    {
      _id: idString,
      businessId: { type: String, required: true, index: true },
      ...definition,
    },
    baseOptions,
  );
  schema.virtual('id').get(function idGetter() {
    return String(this._id);
  });
  schema.set('toJSON', { virtuals: true });
  schema.set('toObject', { virtuals: true });
  return schema;
}

const Business = model(
  'Business',
  tenantSchema({
    name: { type: String, required: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
    settings: { type: Schema.Types.Mixed, default: {} },
  }),
);

const User = model(
  'User',
  tenantSchema({
    name: { type: String, required: true },
    phone: { type: String, required: true },
    email: nullableString,
    pinHash: { type: String, required: true },
    role: { type: String, default: 'staff' },
    active: { type: Boolean, default: true },
  }),
);
User.schema.index({ businessId: 1, phone: 1 }, { unique: true });
User.schema.index({ email: 1 }, { unique: true, sparse: true });

const Product = model(
  'Product',
  tenantSchema({
    name: { type: String, required: true },
    aliases: { type: [String], default: [] },
    nameKey: { type: String, default: '' },
    variant: nullableString,
    brand: nullableString,
    baseUnit: { type: String, default: 'packet' },
    sku: nullableString,
    reorderLevel: decimalString,
    productUnits: {
      type: [
        new Schema(
          {
            unit: { type: String, required: true },
            factorToBase: { type: String, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  }),
);

const Customer = model(
  'Customer',
  tenantSchema({
    name: { type: String, required: true },
    aliases: { type: [String], default: [] },
    nameKey: { type: String, default: '' },
    phone: nullableString,
    notes: nullableString,
  }),
);

const Inventory = model(
  'Inventory',
  tenantSchema({
    productId: { type: String, required: true },
    onHand: decimalString,
    reserved: decimalString,
  }),
);
Inventory.schema.index({ businessId: 1, productId: 1 }, { unique: true });

const Order = model(
  'Order',
  tenantSchema({
    customerId: { type: String, required: true },
    status: { type: String, default: 'confirmed' },
    createdVia: { type: String, default: 'voice' },
    items: {
      type: [
        new Schema(
          {
            id: { type: String, default: () => randomUUID() },
            productId: { type: String, required: true },
            quantity: decimalString,
            unit: nullableString,
            quantityBase: decimalString,
            reservedBase: decimalString,
            backorderedBase: decimalString,
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  }),
);

const Delivery = model(
  'Delivery',
  tenantSchema({
    orderId: { type: String, required: true },
    scheduledFor: nullableString,
    windowEnd: nullableString,
    status: { type: String, default: 'scheduled' },
    notes: nullableString,
    items: {
      type: [
        new Schema({ orderItemId: { type: String, required: true }, quantityBase: decimalString }, { _id: false }),
      ],
      default: [],
    },
  }),
);

const StockMovement = model(
  'StockMovement',
  tenantSchema({
    productId: { type: String, required: true },
    onHandDelta: decimalString,
    reservedDelta: decimalString,
    reason: { type: String, required: true },
    commitId: nullableString,
    refId: nullableString,
    actor: nullableString,
    occurredAt: { type: String, required: true },
  }),
);

const PendingAction = model(
  'PendingAction',
  tenantSchema({
    payload: { type: Schema.Types.Mixed, required: true },
    summary: { type: String, default: '' },
    mode: { type: String, default: 'large' },
    status: { type: String, default: 'pending' },
    autoConfirmEligible: { type: Boolean, default: false },
    transcriptId: nullableString,
    version: { type: Number, default: 1 },
    expiresAt: nullableString,
  }),
);

const Commit = model(
  'Commit',
  tenantSchema({
    pendingActionId: { type: String, required: true },
    idempotencyKey: { type: String, required: true },
    status: { type: String, default: 'applied' },
    appliedAt: nullableString,
    undoneAt: nullableString,
    summary: { type: Schema.Types.Mixed, default: {} },
  }),
);
Commit.schema.index({ businessId: 1, idempotencyKey: 1 }, { unique: true });

const AuditLog = model(
  'AuditLog',
  tenantSchema({
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: nullableString,
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    actor: nullableString,
    commitId: nullableString,
    pendingActionId: nullableString,
    transcriptId: nullableString,
  }),
);

/** Audio is intentionally absent: it is never persisted. */
const Transcript = model(
  'Transcript',
  tenantSchema({
    text: { type: String, required: true },
    language: { type: String, default: 'en' },
    source: { type: String, default: 'text' },
    mode: { type: String, default: 'large' },
    parse: { type: Schema.Types.Mixed, default: null },
    warnings: { type: [String], default: [] },
  }),
);

const ParseFeedback = model(
  'ParseFeedback',
  tenantSchema({
    transcriptId: nullableString,
    pendingActionId: nullableString,
    correction: { type: Schema.Types.Mixed, default: {} },
  }),
);

const IdempotencyKey = model(
  'IdempotencyKey',
  tenantSchema({
    key: { type: String, required: true },
    scope: { type: String, required: true },
    resourceId: nullableString,
    result: { type: Schema.Types.Mixed, default: null },
  }),
);
IdempotencyKey.schema.index({ businessId: 1, key: 1, scope: 1 }, { unique: true });

export {
  Business,
  User,
  Product,
  Customer,
  Inventory,
  Order,
  Delivery,
  StockMovement,
  PendingAction,
  Commit,
  AuditLog,
  Transcript,
  ParseFeedback,
  IdempotencyKey,
};
