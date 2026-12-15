export type Scalar = string | number | boolean | null;

/**
 * One field's condition: equal to a value (null also matches a missing field), one of several values, or a range.
 * Ranges compare raw values, so only use them on fields always written in one format (numbers, server-generated ISO times).
 */
export type Condition = Scalar | { readonly in: readonly Scalar[] } | { readonly gte?: string | number; readonly lt?: string | number };

/** Every listed condition must hold (top-level fields only). `undefined` conditions are ignored, so optional filters can be passed as is. */
export type Where<T> = { readonly [K in keyof T & string]?: Condition | undefined };

export interface FindOptions<T> {
  readonly where?: Where<T>;
  /** Applied in order: [field, 1] ascending, [field, -1] descending. */
  readonly sort?: ReadonlyArray<readonly [keyof T & string, 1 | -1]>;
  readonly skip?: number;
  readonly limit?: number;
}

/**
 * Minimal document store the repositories are written against. Swap the adapter, not the repositories.
 * `find`, `findOne`, `count`, `distinct` and `removeWhere` run in the database, so a growing collection is never loaded whole.
 */
export interface Collection<T extends { readonly id: string }> {
  all(): Promise<T[]>;
  find(options?: FindOptions<T>): Promise<T[]>;
  findOne(where: Where<T>): Promise<T | null>;
  count(where?: Where<T>): Promise<number>;
  /** The different values of a field among matching documents (order unspecified). */
  distinct<K extends keyof T & string>(field: K, where?: Where<T>): Promise<Array<T[K]>>;
  get(id: string): Promise<T | null>;
  put(document: T): Promise<void>;
  remove(id: string): Promise<void>;
  /** Deletes every matching document; returns how many. */
  removeWhere(where: Where<T>): Promise<number>;
}

export const COLLECTIONS = [
  "agency",
  "agents",
  "users",
  "credentials",
  "listings",
  "leads",
  "activities",
  "appointments",
  "deals",
  "favorites",
  "savedSearches",
  "alerts",
  "notifications",
  "tasks",
  "templates",
  "reminders",
  "auditLog",
] as const;

export type CollectionName = (typeof COLLECTIONS)[number];

export interface Database {
  collection<T extends { readonly id: string }>(name: CollectionName): Collection<T>;
  /** Atomically increments and returns the counter (starts at `initial` + 1 when the counter does not exist yet). */
  nextCounter(name: string, initial: number): Promise<number>;
  /** Sets the counter only if it does not exist yet (used when seeding). */
  ensureCounter(name: string, value: number): Promise<void>;
  /** Deletes every document and counter. Only for the seed script's explicit reset. */
  reset(): Promise<void>;
  close(): Promise<void>;
}
