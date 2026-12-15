import type { Database } from "../src/infrastructure/persistence/database";
import { MemoryDatabase } from "../src/infrastructure/persistence/memory-database";
import { MongoDatabase } from "../src/infrastructure/persistence/mongo-database";

/** The same behaviour is required from every adapter. The Mongo run is opt-in: MONGODB_TEST_URI=mongodb://localhost:27017 npm test */
const adapters: Array<[string, () => Promise<Database>]> = [["memory", async () => new MemoryDatabase()]];
if (process.env.MONGODB_TEST_URI) {
  adapters.push(["mongo", () => MongoDatabase.connect(process.env.MONGODB_TEST_URI as string, `darcrm_test_${Date.now()}`)]);
}

describe.each(adapters)("Database contract (%s)", (_name, create) => {
  let db: Database;
  beforeAll(async () => {
    db = await create();
  });
  afterAll(async () => {
    await db.close();
  });

  it("stores, reads, overwrites and removes documents by id", async () => {
    const leads = db.collection<{ id: string; name: string }>("leads");
    await leads.put({ id: "a", name: "first" });
    await leads.put({ id: "a", name: "second" });
    expect(await leads.get("a")).toEqual({ id: "a", name: "second" });
    expect(await leads.all()).toHaveLength(1);
    await leads.remove("a");
    expect(await leads.get("a")).toBeNull();
  });

  it("returns copies, so callers cannot mutate stored state", async () => {
    const agents = db.collection<{ id: string; tags: string[] }>("agents");
    await agents.put({ id: "x", tags: ["one"] });
    const read = await agents.get("x");
    read?.tags.push("two");
    expect((await agents.get("x"))?.tags).toEqual(["one"]);
  });

  it("increments counters atomically and never lowers them on ensureCounter", async () => {
    await db.ensureCounter("ref", 1000);
    await db.ensureCounter("ref", 5);
    const values = await Promise.all([db.nextCounter("ref", 1000), db.nextCounter("ref", 1000), db.nextCounter("ref", 1000)]);
    expect([...values].sort()).toEqual([1001, 1002, 1003]);
  });

  describe("queries", () => {
    type Entry = { id: string; userId: string | null; kind: string; at: string; done?: boolean | null };
    const entries = () => db.collection<Entry>("auditLog");

    beforeEach(async () => {
      await entries().removeWhere({});
      await entries().put({ id: "e1", userId: "u1", kind: "a", at: "2026-01-01T10:00:00.000Z", done: true });
      await entries().put({ id: "e2", userId: "u1", kind: "b", at: "2026-01-03T10:00:00.000Z" });
      await entries().put({ id: "e3", userId: "u2", kind: "a", at: "2026-01-02T10:00:00.000Z", done: null });
      await entries().put({ id: "e4", userId: null, kind: "c", at: "2026-01-04T10:00:00.000Z", done: false });
    });

    const ids = (found: Entry[]) => found.map((entry) => entry.id);

    it("filters by equality, by a list of values and by range, ignoring undefined conditions", async () => {
      expect(ids(await entries().find({ where: { userId: "u1" }, sort: [["at", 1]] }))).toEqual(["e1", "e2"]);
      expect(ids(await entries().find({ where: { kind: { in: ["a", "c"] } }, sort: [["at", 1]] }))).toEqual(["e1", "e3", "e4"]);
      expect(ids(await entries().find({ where: { at: { gte: "2026-01-02", lt: "2026-01-04" } }, sort: [["at", 1]] }))).toEqual(["e3", "e2"]);
      expect(ids(await entries().find({ where: { userId: "u1", kind: undefined }, sort: [["at", 1]] }))).toEqual(["e1", "e2"]);
      expect(ids(await entries().find({ where: { id: { in: ["e4", "e1"] } }, sort: [["id", 1]] }))).toEqual(["e1", "e4"]);
    });

    it("treats a missing field as null", async () => {
      expect(ids(await entries().find({ where: { done: null }, sort: [["id", 1]] }))).toEqual(["e2", "e3"]);
      expect(ids(await entries().find({ where: { userId: null } }))).toEqual(["e4"]);
    });

    it("sorts, skips and limits", async () => {
      expect(ids(await entries().find({ sort: [["at", -1]], skip: 1, limit: 2 }))).toEqual(["e2", "e3"]);
      expect(ids(await entries().find({ sort: [["kind", 1], ["at", -1]] }))).toEqual(["e3", "e1", "e2", "e4"]);
    });

    it("counts, finds one, lists distinct values and removes by condition", async () => {
      expect(await entries().count()).toBe(4);
      expect(await entries().count({ kind: "a" })).toBe(2);
      expect((await entries().findOne({ kind: "b" }))?.id).toBe("e2");
      expect(await entries().findOne({ kind: "zzz" })).toBeNull();
      expect([...(await entries().distinct("userId", { kind: { in: ["a", "b"] } }))].sort()).toEqual(["u1", "u2"]);
      expect(await entries().removeWhere({ at: { lt: "2026-01-03" } })).toBe(2);
      expect(ids(await entries().find({ sort: [["at", 1]] }))).toEqual(["e2", "e4"]);
    });

    it("returns copies from find", async () => {
      const [first] = await entries().find({ where: { id: "e1" } });
      first!.kind = "changed";
      expect((await entries().get("e1"))?.kind).toBe("a");
    });
  });

  it("reset removes every document and counter", async () => {
    await db.collection<{ id: string }>("deals").put({ id: "d1" });
    await db.reset();
    expect(await db.collection("deals").all()).toEqual([]);
    expect(await db.nextCounter("ref", 1000)).toBe(1001);
  });
});
