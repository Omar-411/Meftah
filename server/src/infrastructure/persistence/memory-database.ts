import type { Collection, CollectionName, Condition, Database, FindOptions, Scalar, Where } from "./database";

type Fields = Record<string, unknown>;

const isIn = (condition: Condition): condition is { readonly in: readonly Scalar[] } => typeof condition === "object" && condition !== null && "in" in condition;

/** Same rules as the Mongo adapter: a missing field reads as null. */
function matches(document: Fields, where: Where<Fields> | undefined): boolean {
  for (const [field, condition] of Object.entries(where ?? {})) {
    if (condition === undefined) continue;
    const value = (document[field] ?? null) as Scalar;
    if (isIn(condition)) {
      if (!condition.in.includes(value)) return false;
    } else if (typeof condition === "object" && condition !== null) {
      if (value === null) return false;
      if (condition.gte !== undefined && value < condition.gte) return false;
      if (condition.lt !== undefined && !(value < condition.lt)) return false;
    } else if (value !== condition) return false;
  }
  return true;
}

/** Mongo's order for the values stored here: null/missing first, then numbers, then strings, then booleans. */
function compare(a: unknown, b: unknown): number {
  const rank = (value: unknown) => (value === null || value === undefined ? 0 : typeof value === "number" ? 1 : typeof value === "string" ? 2 : 3);
  const byType = rank(a) - rank(b);
  if (byType !== 0) return byType;
  if (a === b) return 0;
  return (a as string) < (b as string) ? -1 : 1;
}

class MemoryCollection<T extends { readonly id: string }> implements Collection<T> {
  private readonly documents = new Map<string, T>();

  private matching(where: Where<T> | undefined): T[] {
    return [...this.documents.values()].filter((document) => matches(document as unknown as Fields, where as Where<Fields>));
  }

  async all() {
    return [...this.documents.values()].map((document) => structuredClone(document));
  }
  async find(options: FindOptions<T> = {}) {
    const found = this.matching(options.where);
    const sort = options.sort ?? [];
    if (sort.length) {
      found.sort((a, b) => {
        for (const [field, direction] of sort) {
          const order = compare(a[field], b[field]) * direction;
          if (order !== 0) return order;
        }
        return 0;
      });
    }
    const start = options.skip ?? 0;
    const end = options.limit === undefined ? undefined : start + options.limit;
    return found.slice(start, end).map((document) => structuredClone(document));
  }
  async findOne(where: Where<T>) {
    const found = this.matching(where)[0];
    return found ? structuredClone(found) : null;
  }
  async count(where?: Where<T>) {
    return this.matching(where).length;
  }
  async distinct<K extends keyof T & string>(field: K, where?: Where<T>) {
    return [...new Set(this.matching(where).map((document) => document[field]))].map((value) => structuredClone(value));
  }
  async get(id: string) {
    const found = this.documents.get(id);
    return found ? structuredClone(found) : null;
  }
  async put(document: T) {
    this.documents.set(document.id, structuredClone(document));
  }
  async remove(id: string) {
    this.documents.delete(id);
  }
  async removeWhere(where: Where<T>) {
    const doomed = this.matching(where);
    for (const document of doomed) this.documents.delete(document.id);
    return doomed.length;
  }
}

/** Process-local database for development and tests. Data is lost on restart. */
export class MemoryDatabase implements Database {
  private readonly collections = new Map<CollectionName, MemoryCollection<{ id: string }>>();
  private readonly counters = new Map<string, number>();

  collection<T extends { readonly id: string }>(name: CollectionName): Collection<T> {
    let collection = this.collections.get(name);
    if (!collection) {
      collection = new MemoryCollection();
      this.collections.set(name, collection);
    }
    return collection as unknown as Collection<T>;
  }

  async nextCounter(name: string, initial: number) {
    const next = (this.counters.get(name) ?? initial) + 1;
    this.counters.set(name, next);
    return next;
  }

  async ensureCounter(name: string, value: number) {
    if (!this.counters.has(name)) this.counters.set(name, value);
  }

  async reset() {
    this.collections.clear();
    this.counters.clear();
  }

  async close() {}
}
