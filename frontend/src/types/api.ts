export type Mode = 'large' | 'short';
export type LanguageHint = 'hi_en' | 'hi' | 'en';
export type FieldState = 'filled' | 'needs_check' | 'blank';

export interface LoginRequest {
  phone: string;
  pin: string;
}

export interface RegisterRequest {
  fullName: string;
  shopName: string;
  shopType: string;
  email: string;
  phone: string;
  pin: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  businessId: string;
}

export interface TextRequest {
  text: string;
  mode: Mode;
  languageHint: LanguageHint;
  autoConfirmEligible: boolean;
}

export interface VoiceRequest {
  audio: Blob;
  filename: string;
  mode: Mode;
  languageHint: LanguageHint;
  autoConfirmEligible: boolean;
}

export interface Candidate {
  value: string;
  label?: string;
  confidence?: number;
}

/** Review chips are non-binding candidates; the user must tap one to apply it. */
export type FieldCandidate = Candidate;

export interface ActionItemSpec {
  productId?: string | null;
  productName?: string | null;
  quantityBase?: string | null;
  unit?: string | null;
  pricePerUnit?: string | null;
  lineTotal?: string | null;
  resolvedProductId?: string | null;
  candidates?: Candidate[];
}

export interface ActionSpec {
  type: string;
  description?: string;
  customerId?: string | null;
  customerName?: string | null;
  deliveryDate?: string | null;
  items?: ActionItemSpec[];
  productId?: string | null;
  productName?: string | null;
  quantityBase?: string | null;
  unit?: string | null;
  candidates?: Record<string, Candidate[]>;
  warnings?: string[];
  [key: string]: unknown;
}

export interface ActionPayload {
  actions: ActionSpec[];
  [key: string]: unknown;
}

export interface ParseField {
  value?: unknown;
  state: FieldState;
  confidence?: number;
  candidates?: FieldCandidate[];
  rawSpan?: string | null;
  issues?: string[];
}

export interface ParseIntent {
  type: string;
  issues?: string[];
  fields: Record<string, ParseField>;
}

/** Exact parse-only contract from the ML service, passed through the backend. */
export interface ParseResult {
  language?: LanguageHint | string;
  intents: ParseIntent[];
  warnings?: string[];
}

/** Backwards-compatible alias for older callers. */
export type PipelineParse = ParseResult;

export interface PendingPatch {
  expectedVersion: number;
  payload?: Record<string, unknown>;
  summary?: string;
}

export interface PendingOut {
  id: string;
  businessId: string;
  version: number;
  status: 'pending' | 'confirmed' | 'rejected';
  payload: ActionPayload;
  summary?: string | null;
  confidenceSummary?: Record<string, unknown>;
  fieldStates?: Record<string, FieldState>;
  candidateSelections?: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
}

export interface CommitOut {
  id: string;
  businessId: string;
  status: 'active' | 'undone';
  summary?: string | null;
  actor?: string | null;
  undoneAt?: string | null;
  undoDeadline?: string | null;
  createdAt?: string;
  [key: string]: unknown;
}

export interface PipelineResponse {
  transcript: string;
  parse: ParseResult;
  pending?: PendingOut | null;
  results?: unknown;
  warnings?: string[];
  autoConfirmed?: boolean;
}

export interface RefreshResponse {
  accessToken: string;
}

export interface InventoryItem {
  productId: string;
  name: string;
  variant?: string | null;
  price?: string | null;
  brand?: string | null;
  category?: string | null;
  onHand: string;
  reserved: string;
  available: string;
  low: boolean;
}

export type OrderPriority = 'high' | 'medium' | 'low';
export type PaymentStatus = 'paid' | 'cod';

export interface Order {
  id: string;
  orderNumber?: number | string;
  priority?: OrderPriority | string;
  paymentStatus?: PaymentStatus | string;
  status?: string;
  customerId?: string;
  customerName?: string | null;
  items?: OrderItemSpec[];
  deliveryDate?: string | null;
  total?: string;
}

export interface OrderItemSpec {
  productId?: string;
  name?: string;
  quantity?: string;
  unit?: string;
}

export interface Delivery {
  id: string;
  deliveryNumber?: number | string;
  orderId?: string;
  orderNumber?: number | string;
  priority?: OrderPriority | string;
  customerName?: string | null;
  customerId?: string | null;
  scheduledDate?: string | null;
  scheduledTime?: string | null;
  status?: string;
  address?: string | null;
}

export interface DailySummary {
  date: string;
  orders: number | { count: number; byStatus?: Record<string, number> };
  deliveries: number | { count: number; byStatus?: Record<string, number> };
  stockMovements: number | { count: number; byStatus?: Record<string, number> };
  warnings?: string[];
}

export interface ImportError {
  row?: number;
  message: string;
}

export interface ImportResult {
  created: number;
  updated: number;
  /** Backend currently returns human-readable strings; structured rows are also accepted. */
  errors: Array<ImportError | string>;
}
