import { MongoClient, type Collection as MongoCollectionType, type Db, type Filter, type IndexDirection, type Sort } from "mongodb";
import { COLLECTIONS, type Collection, type CollectionName, type Database, type FindOptions, type Where } from "./database";

type StoredDocument = { _id: string } & Record<string, unknown>;

/** Documents are stored with `_id = id`. */
const storedField = (field: string) => (field === "id" ? "_id" : field);

function toFilter<T>(where: Where<T> | undefined): Filter<StoredDocument> {
  const filter: Record<string, unknown> = {};
  for (const [field, condition] of Object.entries(where ?? {}) as Array<[string, Where<T>[keyof Where<T>]]>) {
    if (condition === undefined) continue;
    const key = storedField(field);
    if (typeof condition !== "object" || condition === null) filter[key] = condition;
    else if ("in" in condition) filter[key] = { $in: [...condition.in] };
    else filter[key] = { ...(condition.gte !== undefined ? { $gte: condition.gte } : {}), ...(condition.lt !== undefined ? { $lt: condition.lt } : {}) };
  }
  return filter as Filter<StoredDocument>;
}

class MongoDocumentCollection<T extends { readonly id: string }> implements Collection<T> {
  constructor(private readonly collection: MongoCollectionType<StoredDocument>) {}

  private static fromStored<T extends { readonly id: string }>({ _id, ...rest }: StoredDocument): T {
    return { id: _id, ...rest } as unknown as T;
  }

  async all() {
    const documents = await this.collection.find({}).toArray();
    return documents.map((document) => MongoDocumentCollection.fromStored<T>(document));
  }

  async find(options: FindOptions<T> = {}) {
    let cursor = this.collection.find(toFilter(options.where));
    if (options.sort?.length) {
      const sort: Array<[string, 1 | -1]> = options.sort.map(([field, direction]) => [storedField(field), direction]);
      cursor = cursor.sort(sort as Sort);
    }
    if (options.skip) cursor = cursor.skip(options.skip);
    if (options.limit !== undefined) cursor = cursor.limit(options.limit);
    return (await cursor.toArray()).map((document) => MongoDocumentCollection.fromStored<T>(document));
  }

  async findOne(where: Where<T>) {
    const document = await this.collection.findOne(toFilter(where));
    return document ? MongoDocumentCollection.fromStored<T>(document) : null;
  }

  async count(where?: Where<T>) {
    return this.collection.countDocuments(toFilter(where));
  }

  async distinct<K extends keyof T & string>(field: K, where?: Where<T>) {
    return (await this.collection.distinct(storedField(field), toFilter(where))) as Array<T[K]>;
  }

  async get(id: string) {
    const document = await this.collection.findOne({ _id: id });
    return document ? MongoDocumentCollection.fromStored<T>(document) : null;
  }

  async put({ id, ...rest }: T) {
    await this.collection.replaceOne({ _id: id }, { _id: id, ...rest } as StoredDocument, { upsert: true });
  }

  async remove(id: string) {
    await this.collection.deleteOne({ _id: id });
  }

  async removeWhere(where: Where<T>) {
    return (await this.collection.deleteMany(toFilter(where))).deletedCount;
  }
}

/** Indexes behind the repositories' queries: per user, per lead, per agent, and the activity log by date. */
const INDEXES: ReadonlyArray<readonly [CollectionName, Record<string, IndexDirection>]> = [
  ["auditLog", { at: -1 }],
  ["auditLog", { actorId: 1, at: -1 }],
  ["auditLog", { action: 1, at: -1 }],
  ["notifications", { userId: 1 }],
  ["activities", { leadId: 1 }],
  ["appointments", { agentId: 1 }],
  ["appointments", { leadId: 1 }],
  ["tasks", { agentId: 1 }],
  ["tasks", { leadId: 1 }],
  ["leads", { agentId: 1 }],
  ["deals", { agentId: 1 }],
  ["listings", { agentId: 1 }],
  ["listings", { visibility: 1, status: 1 }],
  ["favorites", { userId: 1 }],
  ["favorites", { listingId: 1 }],
  ["savedSearches", { userId: 1 }],
  ["alerts", { userId: 1 }],
];

/**
 * MongoDB adapter. Documents are stored with `_id = id`.
 * Repositories query by field (find/count/distinct run in Mongo); only free-text search and date windows are
 * filtered afterwards in memory, on the already narrowed set.
 */
export class MongoDatabase implements Database {
  private constructor(
    private readonly client: MongoClient,
    private readonly db: Db,
  ) {}

  static async connect(uri: string, databaseName: string): Promise<MongoDatabase> {
    const client = await new MongoClient(uri, { serverSelectionTimeoutMS: 8_000 }).connect();
    const database = new MongoDatabase(client, client.db(databaseName));
    await database.db.collection("credentials").createIndex({ email: 1 }, { unique: true });
    await database.db.collection("listings").createIndex({ slug: 1 }, { unique: true });
    await database.db.collection("listings").createIndex({ ref: 1 }, { unique: true });
    // createIndex does nothing when the index already exists, so this stays cheap on every start.
    await Promise.all(INDEXES.map(([name, keys]) => database.db.collection(name).createIndex(keys)));
    return database;
  }

  collection<T extends { readonly id: string }>(name: CollectionName): Collection<T> {
    return new MongoDocumentCollection<T>(this.db.collection<StoredDocument>(name));
  }

  async nextCounter(name: string, initial: number) {
    const result = await this.db
      .collection<{ _id: string; value: number }>("counters")
      .findOneAndUpdate({ _id: name }, [{ $set: { value: { $add: [{ $ifNull: ["$value", initial] }, 1] } } }], { upsert: true, returnDocument: "after" });
    if (!result) throw new Error(`Compteur introuvable : ${name}`);
    return result.value;
  }

  async ensureCounter(name: string, value: number) {
    await this.db.collection<{ _id: string; value: number }>("counters").updateOne({ _id: name }, { $setOnInsert: { value } }, { upsert: true });
  }

  async reset() {
    for (const name of [...COLLECTIONS, "counters"]) await this.db.collection(name).deleteMany({});
  }

  async close() {
    await this.client.close();
  }
}
