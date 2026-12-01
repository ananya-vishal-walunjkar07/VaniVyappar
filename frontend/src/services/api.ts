import type {
  CommitOut,
  DailySummary,
  Delivery,
  ImportResult,
  InventoryItem,
  LanguageHint,
  LoginResponse,
  Mode,
  Order,
  PendingOut,
  PendingPatch,
  PipelineResponse,
  RefreshResponse,
  RegisterRequest,
  TextRequest,
  VoiceRequest,
} from '../types/api';

// Same-origin public path. Vercel rewrites /api/* to the backend service;
// local Vite dev proxies it to localhost:8000 (see vite.config.ts).
const DEFAULT_API_BASE = '/api';
const ACCESS_TOKEN_KEY = 'vanivyappar.accessToken';
const REFRESH_TOKEN_KEY = 'vanivyappar.refreshToken';
const BUSINESS_ID_KEY = 'vanivyappar.businessId';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function apiBase(): string {
  const configured = import.meta.env.VITE_API_BASE;
  const value =
    typeof configured === 'string' && configured.trim() !== ''
      ? configured.trim()
      : DEFAULT_API_BASE;
  return value.replace(/\/+$/, '');
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be disabled; in-memory token state still works for this session.
  }
}

function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore disabled storage.
  }
}

export function getAccessToken(): string | null {
  return readStorage(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return readStorage(REFRESH_TOKEN_KEY);
}

export function getBusinessId(): string | null {
  return readStorage(BUSINESS_ID_KEY);
}

/** Web MVP keeps tokens in localStorage; a Flutter wrapper should move them to secure storage. */
export function storeTokens(tokens: LoginResponse): void {
  writeStorage(ACCESS_TOKEN_KEY, tokens.accessToken);
  writeStorage(REFRESH_TOKEN_KEY, tokens.refreshToken);
  writeStorage(BUSINESS_ID_KEY, tokens.businessId);
}

function storeAccessToken(token: string): void {
  writeStorage(ACCESS_TOKEN_KEY, token);
}

export function clearTokens(): void {
  removeStorage(ACCESS_TOKEN_KEY);
  removeStorage(REFRESH_TOKEN_KEY);
  removeStorage(BUSINESS_ID_KEY);
}

/** Idempotency keys for confirm/undo. crypto.randomUUID is the primary source. */
export function newIdempotencyKey(): string {
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.randomUUID === 'function') {
    return webCrypto.randomUUID();
  }
  if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
    const bytes = webCrypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error('Secure random source unavailable; cannot create idempotency key');
}

function isBodyStructured(body: BodyInit | null | undefined): boolean {
  if (body === null || body === undefined) return false;
  return (
    typeof body === 'string' ||
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer
  );
}

function errorMessageFrom(data: unknown, status: number): string {
  if (typeof data === 'object' && data !== null) {
    const record = data as Record<string, unknown>;
    const candidate = record.detail ?? record.message ?? record.error;
    if (typeof candidate === 'string' && candidate.trim() !== '') return candidate;
  }
  return `Request failed with status ${status}`;
}

async function readError(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    return errorMessageFrom(data, response.status);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

async function decode<T>(response: Response): Promise<T> {
  if (!response.ok) {
    if (response.status === 401) clearTokens();
    throw new ApiError(await readError(response), response.status);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

interface RequestOptions {
  auth?: boolean;
  retry?: boolean;
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  options: RequestOptions = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (
    isBodyStructured(init.body) &&
    typeof init.body === 'string' &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAccessToken();
  if (options.auth !== false && token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const url = `${apiBase()}${path}`;
  let response = await fetch(url, { ...init, headers });

  if (response.status === 401 && options.auth !== false && options.retry !== false && getRefreshToken()) {
    try {
      const refreshed = await refreshSession();
      headers.set('Authorization', `Bearer ${refreshed.accessToken}`);
      response = await fetch(url, { ...init, headers });
    } catch {
      clearTokens();
      throw new ApiError('Session expired. Please sign in again.', 401);
    }
  }

  return decode<T>(response);
}

function isCommit(value: unknown): value is CommitOut {
  return typeof value === 'object' && value !== null && 'id' in value;
}

function commitFrom(data: CommitOut | { commit: CommitOut }): CommitOut {
  if (isCommit(data)) return data;
  return data.commit;
}

export async function login(phone: string, pin: string): Promise<LoginResponse> {
  const tokens = await request<LoginResponse>(
    '/auth/login',
    { method: 'POST', body: JSON.stringify({ phone, pin }) },
    { auth: false },
  );
  storeTokens(tokens);
  return tokens;
}

export async function register(input: RegisterRequest): Promise<LoginResponse> {
  const tokens = await request<LoginResponse>(
    '/auth/register',
    { method: 'POST', body: JSON.stringify(input) },
    { auth: false },
  );
  storeTokens(tokens);
  return tokens;
}

export async function refreshSession(): Promise<RefreshResponse> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) throw new ApiError('No refresh token', 401);
  const result = await request<RefreshResponse>(
    '/auth/refresh',
    { method: 'POST', body: JSON.stringify({ refreshToken }) },
    { auth: false, retry: false },
  );
  storeAccessToken(result.accessToken);
  return result;
}

export function sendText(input: TextRequest): Promise<PipelineResponse> {
  return request<PipelineResponse>('/text', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function sendVoice(input: VoiceRequest): Promise<PipelineResponse> {
  const body = new FormData();
  body.append('audio', input.audio, input.filename);
  body.append('mode', input.mode);
  body.append('languageHint', input.languageHint);
  body.append('autoConfirmEligible', String(input.autoConfirmEligible));
  return request<PipelineResponse>('/voice', { method: 'POST', body });
}

export function listPending(status = 'pending'): Promise<PendingOut[]> {
  const query = new URLSearchParams({ status });
  return request<PendingOut[]>(`/pending?${query.toString()}`);
}

export function getPending(id: string): Promise<PendingOut> {
  return request<PendingOut>(`/pending/${encodeURIComponent(id)}`);
}

export function patchPending(id: string, patch: PendingPatch): Promise<PendingOut> {
  return request<PendingOut>(`/pending/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function rejectPending(id: string): Promise<PendingOut> {
  return request<PendingOut>(`/pending/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
  });
}

/** Always sends a fresh Idempotency-Key; submit is an explicit user tap. */
export async function confirmPending(id: string): Promise<{ commit: CommitOut }> {
  const data = await request<CommitOut | { commit: CommitOut }>(
    `/pending/${encodeURIComponent(id)}/confirm`,
    {
      method: 'POST',
      headers: { 'Idempotency-Key': newIdempotencyKey() },
    },
  );
  return { commit: commitFrom(data) };
}

export async function undoCommit(id: string): Promise<{ commit: CommitOut }> {
  const data = await request<CommitOut | { commit: CommitOut }>(
    `/commits/${encodeURIComponent(id)}/undo`,
    {
      method: 'POST',
      headers: { 'Idempotency-Key': newIdempotencyKey() },
    },
  );
  return { commit: commitFrom(data) };
}

export function listCommits(limit = 50): Promise<CommitOut[]> {
  return request<CommitOut[]>(`/commits?limit=${limit}`);
}

export function getInventory(): Promise<InventoryItem[]> {
  return request<InventoryItem[]>('/inventory');
}

export function getOrders(params: { status?: string; customerId?: string } = {}): Promise<Order[]> {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.customerId) query.set('customerId', params.customerId);
  const suffix = query.toString() === '' ? '' : `?${query.toString()}`;
  return request<Order[]>(`/orders${suffix}`);
}

export function getDeliveries(params: { from?: string; to?: string } = {}): Promise<Delivery[]> {
  const query = new URLSearchParams();
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  const suffix = query.toString() === '' ? '' : `?${query.toString()}`;
  return request<Delivery[]>(`/deliveries${suffix}`);
}

export function getDailySummary(date: string): Promise<DailySummary> {
  const query = new URLSearchParams({ date });
  return request<DailySummary>(`/summary/daily?${query.toString()}`);
}

export function importProducts(file: File): Promise<ImportResult> {
  const body = new FormData();
  body.append('file', file);
  return request<ImportResult>('/import/products', { method: 'POST', body });
}

export type { LanguageHint, Mode };
