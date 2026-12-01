import { randomUUID, clone, nowIso } from '../utils.js';

const COLLECTIONS = [
  'businesses', 'users', 'products', 'customers', 'inventories', 'orders', 'deliveries',
  'stockMovements', 'pendings', 'commits', 'audits', 'transcripts', 'feedback', 'idempotencies',
];

/**
 * In-memory repository used by unit/integration tests. Implements the same interface as
 * MongoRepository, including a snapshot-based transaction (rollback on thrown error).
 * Production uses MongoRepository; no test-only code paths exist in the services.
 */
export class MemoryRepository {
  constructor({ fixture = null } = {}) {
    this.data = Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
    if (fixture) this.loadFixture(fixture);
  }

  loadFixture(data) {
    this.data.businesses = [clone(data.business)];
    this.data.users = [clone(data.user)];
    this.data.products = clone(data.products ?? []);
    this.data.customers = clone(data.customers ?? []);
    this.data.inventories = clone(data.inventories ?? []);
    for (const name of ['orders', 'deliveries', 'stockMovements', 'pendings', 'commits', 'audits', 'transcripts', 'feedback', 'idempotencies']) {
      this.data[name] = [];
    }
    return data;
  }

  reset(fixture = null) {
    this.data = Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
    if (fixture) this.loadFixture(fixture);
    return fixture;
  }

  async transaction(fn) {
    const snapshot = clone(this.data);
    try {
      return await fn(null);
    } catch (error) {
      this.data = snapshot;
      throw error;
    }
  }

  _insert(name, doc) {
    const now = nowIso();
    const row = { ...clone(doc), id: doc.id ?? randomUUID(), createdAt: doc.createdAt ?? now, updatedAt: now };
    this.data[name].push(row);
    return clone(row);
  }

  _get(name, businessId, id) {
    return clone(this.data[name].find((r) => r.businessId === businessId && r.id === id) ?? null);
  }

  _list(name, businessId) {
    return clone(this.data[name].filter((r) => r.businessId === businessId));
  }

  _update(name, businessId, id, patch) {
    const row = this.data[name].find((r) => r.businessId === businessId && r.id === id);
    if (!row) return null;
    Object.assign(row, clone(patch), { updatedAt: nowIso() });
    return clone(row);
  }

  // -- auth / tenant -------------------------------------------------------
  async findBusinessById(id) {
    return clone(this.data.businesses.find((b) => b.id === id) ?? null);
  }

  async createBusiness(doc) {
    return this._insert('businesses', doc);
  }

  async listBusinesses() {
    return clone(this.data.businesses);
  }

  async findUserByPhone(phone, businessId = null) {
    return clone(
      this.data.users.find((u) => u.phone === phone && (!businessId || u.businessId === businessId)) ?? null,
    );
  }

  async findUserByEmail(email, businessId = null) {
    return clone(
      this.data.users.find((u) => u.email === email && (!businessId || u.businessId === businessId)) ?? null,
    );
  }

  async createUser(doc) {
    return this._insert('users', doc);
  }

  async findUserById(userId, businessId) {
    return this._get('users', businessId, userId);
  }

  // -- products / customers -----------------------------------------------
  async listProducts(businessId) {
    return this._list('products', businessId);
  }

  async findProductById(businessId, productId) {
    return this._get('products', businessId, productId);
  }

  async upsertProducts(businessId, rows) {
    let created = 0;
    let updated = 0;
    for (const row of rows) {
      const sku = row.sku ?? null;
      const existing = this.data.products.find((p) => p.businessId === businessId && sku && p.sku === sku);
      if (existing) {
        Object.assign(existing, clone(row), { updatedAt: nowIso() });
        updated += 1;
      } else {
        this._insert('products', { ...row, businessId });
        created += 1;
      }
    }
    return { created, updated };
  }

  async listCustomers(businessId) {
    return this._list('customers', businessId);
  }

  async findCustomerById(businessId, customerId) {
    return this._get('customers', businessId, customerId);
  }

  // -- inventory -----------------------------------------------------------
  async listInventory(businessId) {
    return this._list('inventories', businessId);
  }

  async getInventory(businessId, productId) {
    return clone(this.data.inventories.find((r) => r.businessId === businessId && r.productId === productId) ?? null);
  }

  async setInventory(businessId, productId, values) {
    const existing = this.data.inventories.find((r) => r.businessId === businessId && r.productId === productId);
    if (existing) return this._update('inventories', businessId, existing.id, values);
    return this._insert('inventories', { businessId, productId, ...values });
  }

  async listStockMovements(businessId) {
    return this._list('stockMovements', businessId);
  }

  async addStockMovement(doc) {
    return this._insert('stockMovements', doc);
  }

  // -- orders / deliveries -------------------------------------------------
  async listOrders(businessId, filters = {}) {
    let rows = this._list('orders', businessId);
    if (filters.status) rows = rows.filter((r) => r.status === filters.status);
    if (filters.customerId) rows = rows.filter((r) => r.customerId === filters.customerId);
    return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  async getOrder(businessId, id) {
    return this._get('orders', businessId, id);
  }

  async addOrder(doc) {
    return this._insert('orders', doc);
  }

  async updateOrder(businessId, id, patch) {
    return this._update('orders', businessId, id, patch);
  }

  async listDeliveries(businessId, filters = {}) {
    let rows = this._list('deliveries', businessId);
    if (filters.from) rows = rows.filter((r) => String(r.scheduledFor) >= String(filters.from));
    if (filters.to) rows = rows.filter((r) => String(r.scheduledFor) <= String(filters.to));
    return rows.sort((a, b) => String(a.scheduledFor ?? '').localeCompare(String(b.scheduledFor ?? '')));
  }

  async getDelivery(businessId, id) {
    return this._get('deliveries', businessId, id);
  }

  async addDelivery(doc) {
    return this._insert('deliveries', doc);
  }

  async updateDelivery(businessId, id, patch) {
    return this._update('deliveries', businessId, id, patch);
  }

  async deleteDelivery(businessId, id) {
    const before = this.data.deliveries.length;
    this.data.deliveries = this.data.deliveries.filter((r) => !(r.businessId === businessId && r.id === id));
    return this.data.deliveries.length < before;
  }

  // -- drafts / commits ----------------------------------------------------
  async addPending(doc) {
    return this._insert('pendings', doc);
  }

  async getPending(businessId, id) {
    return this._get('pendings', businessId, id);
  }

  async listPending(businessId, status = null) {
    const rows = this._list('pendings', businessId).filter((r) => !status || r.status === status);
    return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  async updatePending(businessId, id, patch) {
    return this._update('pendings', businessId, id, patch);
  }

  async addCommit(doc) {
    return this._insert('commits', doc);
  }

  async getCommit(businessId, id) {
    return this._get('commits', businessId, id);
  }

  async findCommitByKey(businessId, key) {
    return clone(this.data.commits.find((c) => c.businessId === businessId && c.idempotencyKey === key) ?? null);
  }

  async findCommitByPending(businessId, pendingId) {
    return clone(this.data.commits.find((c) => c.businessId === businessId && c.pendingActionId === pendingId) ?? null);
  }

  async listCommits(businessId, limit = 50) {
    return this._list('commits', businessId)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, limit);
  }

  async updateCommit(businessId, id, patch) {
    return this._update('commits', businessId, id, patch);
  }

  // -- audit / transcripts / idempotency ----------------------------------
  async addAudit(doc) {
    return this._insert('audits', doc);
  }

  async listAudits(businessId) {
    return this._list('audits', businessId);
  }

  async addTranscript(doc) {
    return this._insert('transcripts', doc);
  }

  async getTranscript(businessId, id) {
    return this._get('transcripts', businessId, id);
  }

  async updateTranscript(businessId, id, patch) {
    return this._update('transcripts', businessId, id, patch);
  }

  async addFeedback(doc) {
    return this._insert('feedback', doc);
  }

  async getIdempotency(businessId, key, scope) {
    return clone(
      this.data.idempotencies.find((r) => r.businessId === businessId && r.key === key && r.scope === scope) ?? null,
    );
  }

  async addIdempotency(doc) {
    return this._insert('idempotencies', doc);
  }
}
