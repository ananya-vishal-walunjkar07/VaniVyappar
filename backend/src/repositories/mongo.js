import {
  Business, User, Product, Customer, Inventory, Order, Delivery, StockMovement,
  PendingAction, Commit, AuditLog, Transcript, ParseFeedback, IdempotencyKey,
} from '../db/models.js';
import { plain } from '../utils.js';

const opts = (ctx) => (ctx ? { session: ctx } : {});
const lean = async (query, fields) => plain(await query.lean(fields ?? {}).exec());

/** Production repository. Every method is businessId-scoped; ctx is a Mongo session. */
export class MongoRepository {
  constructor(connection = null) {
    this.connection = connection;
  }

  /** Run fn in a Mongo transaction when available (replica set/mongos); best-effort standalone fallback. */
  async transaction(fn) {
    if (!this.connection) return fn(null);
    const session = await this.connection.startSession();
    let result;
    try {
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } catch (error) {
      const unsupported = /transaction numbers|transactions are not supported|not a replica set|Transaction .*not supported/iu.test(error.message);
      if (unsupported) return fn(null);
      throw error;
    } finally {
      await session.endSession();
    }
  }

  static async insert(model, doc, ctx) {
    return plain(await new model(doc).save(opts(ctx)));
  }

  static async patch(model, businessId, id, update, ctx) {
    return lean(model.findOneAndUpdate(
      { businessId, _id: id },
      { $set: update },
      { new: true, ...opts(ctx) },
    ));
  }

  // -- auth / tenant -------------------------------------------------------
  async findBusinessById(id, ctx) {
    return lean(Business.findOne({ _id: id }, null, opts(ctx)));
  }

  async createBusiness(doc, ctx) {
    return MongoRepository.insert(Business, doc, ctx);
  }

  async listBusinesses(ctx) {
    return plain(await Business.find({}, null, opts(ctx)));
  }

  async findUserByPhone(phone, businessId = null, ctx) {
    const query = { phone };
    if (businessId) query.businessId = businessId;
    return lean(User.findOne(query, null, opts(ctx)));
  }

  async findUserByEmail(email, businessId = null, ctx) {
    const query = { email };
    if (businessId) query.businessId = businessId;
    return lean(User.findOne(query, null, opts(ctx)));
  }

  async createUser(doc, ctx) {
    return MongoRepository.insert(User, doc, ctx);
  }

  async findUserById(userId, businessId, ctx) {
    return lean(User.findOne({ _id: userId, businessId }, null, opts(ctx)));
  }

  // -- products / customers ------------------------------------------------
  async listProducts(businessId, ctx) {
    return lean(Product.find({ businessId }, null, opts(ctx)));
  }

  async findProductById(businessId, productId, ctx) {
    return lean(Product.findOne({ businessId, _id: productId }, null, opts(ctx)));
  }

  async upsertProducts(businessId, rows, ctx) {
    let created = 0;
    let updated = 0;
    for (const row of rows) {
      const filter = { businessId, sku: row.sku ?? null };
      const exists = await Product.exists(filter, opts(ctx));
      await Product.updateOne(filter, { $set: row }, { upsert: true, ...opts(ctx) });
      if (exists) updated += 1;
      else created += 1;
    }
    return { created, updated };
  }

  async listCustomers(businessId, ctx) {
    return lean(Customer.find({ businessId }, null, opts(ctx)));
  }

  async findCustomerById(businessId, customerId, ctx) {
    return lean(Customer.findOne({ businessId, _id: customerId }, null, opts(ctx)));
  }

  // -- inventory -----------------------------------------------------------
  async listInventory(businessId, ctx) {
    return lean(Inventory.find({ businessId }, null, opts(ctx)));
  }

  async getInventory(businessId, productId, ctx) {
    return lean(Inventory.findOne({ businessId, productId }, null, opts(ctx)));
  }

  async setInventory(businessId, productId, values, ctx) {
    // Inventory is keyed by productId, not by its own id.
    return lean(Inventory.findOneAndUpdate(
      { businessId, productId },
      { $set: values, $setOnInsert: { businessId, productId } },
      { new: true, upsert: true, ...opts(ctx) },
    ));
  }

  async listStockMovements(businessId, ctx) {
    return lean(StockMovement.find({ businessId }, null, opts(ctx)));
  }

  async addStockMovement(doc, ctx) {
    return MongoRepository.insert(StockMovement, doc, ctx);
  }

  // -- orders / deliveries -------------------------------------------------
  async listOrders(businessId, filters = {}, ctx) {
    const query = { businessId };
    if (filters.status) query.status = filters.status;
    if (filters.customerId) query.customerId = filters.customerId;
    return lean(Order.find(query, null, opts(ctx)).sort({ createdAt: -1 }));
  }

  async getOrder(businessId, id, ctx) {
    return lean(Order.findOne({ businessId, _id: id }, null, opts(ctx)));
  }

  async addOrder(doc, ctx) {
    return MongoRepository.insert(Order, doc, ctx);
  }

  async updateOrder(businessId, id, patch, ctx) {
    return MongoRepository.patch(Order, businessId, id, patch, ctx);
  }

  async listDeliveries(businessId, filters = {}, ctx) {
    const query = { businessId };
    if (filters.from) query.scheduledFor = { $gte: String(filters.from) };
    if (filters.to) query.scheduledFor = { ...(query.scheduledFor ?? {}), $lte: String(filters.to) };
    return lean(Delivery.find(query, null, opts(ctx)).sort({ scheduledFor: 1 }));
  }

  async getDelivery(businessId, id, ctx) {
    return lean(Delivery.findOne({ businessId, _id: id }, null, opts(ctx)));
  }

  async addDelivery(doc, ctx) {
    return MongoRepository.insert(Delivery, doc, ctx);
  }

  async updateDelivery(businessId, id, patch, ctx) {
    return MongoRepository.patch(Delivery, businessId, id, patch, ctx);
  }

  async deleteDelivery(businessId, id, ctx) {
    const result = await Delivery.deleteOne({ businessId, _id: id }, opts(ctx));
    return result.deletedCount > 0;
  }

  // -- drafts / commits ----------------------------------------------------
  async addPending(doc, ctx) {
    return MongoRepository.insert(PendingAction, doc, ctx);
  }

  async getPending(businessId, id, ctx) {
    return lean(PendingAction.findOne({ businessId, _id: id }, null, opts(ctx)));
  }

  async listPending(businessId, status = null, ctx) {
    const query = { businessId };
    if (status) query.status = status;
    return lean(PendingAction.find(query, null, opts(ctx)).sort({ createdAt: -1 }));
  }

  async updatePending(businessId, id, patch, ctx) {
    return MongoRepository.patch(PendingAction, businessId, id, patch, ctx);
  }

  async addCommit(doc, ctx) {
    return MongoRepository.insert(Commit, doc, ctx);
  }

  async getCommit(businessId, id, ctx) {
    return lean(Commit.findOne({ businessId, _id: id }, null, opts(ctx)));
  }

  async findCommitByKey(businessId, key, ctx) {
    return lean(Commit.findOne({ businessId, idempotencyKey: key }, null, opts(ctx)));
  }

  async findCommitByPending(businessId, pendingId, ctx) {
    return lean(Commit.findOne({ businessId, pendingActionId: pendingId }, null, opts(ctx)));
  }

  async listCommits(businessId, limit = 50, ctx) {
    return lean(Commit.find({ businessId }, null, opts(ctx)).sort({ createdAt: -1 }).limit(limit));
  }

  async updateCommit(businessId, id, patch, ctx) {
    return MongoRepository.patch(Commit, businessId, id, patch, ctx);
  }

  // -- audit / transcripts / idempotency ----------------------------------
  async addAudit(doc, ctx) {
    return MongoRepository.insert(AuditLog, doc, ctx);
  }

  async listAudits(businessId, ctx) {
    return lean(AuditLog.find({ businessId }, null, opts(ctx)));
  }

  async addTranscript(doc, ctx) {
    return MongoRepository.insert(Transcript, doc, ctx);
  }

  async getTranscript(businessId, id, ctx) {
    return lean(Transcript.findOne({ businessId, _id: id }, null, opts(ctx)));
  }

  async updateTranscript(businessId, id, patch, ctx) {
    return MongoRepository.patch(Transcript, businessId, id, patch, ctx);
  }

  async addFeedback(doc, ctx) {
    return MongoRepository.insert(ParseFeedback, doc, ctx);
  }

  async getIdempotency(businessId, key, scope, ctx) {
    return lean(IdempotencyKey.findOne({ businessId, key, scope }, null, opts(ctx)));
  }

  async addIdempotency(doc, ctx) {
    return MongoRepository.insert(IdempotencyKey, doc, ctx);
  }
}
