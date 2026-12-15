import { AUDIT_ACTIONS, AUDIT_CATEGORY_LABELS, pageAuditEntries, type AuditAction, type AuditCategory, type AuditEntry } from "../src/domain/audit/audit";
import { MemoryDatabase } from "../src/infrastructure/persistence/memory-database";
import { CollectionAuditLogRepository } from "../src/infrastructure/persistence/repositories/audit";

const actions = Object.keys(AUDIT_ACTIONS) as AuditAction[];
const actors = [
  { id: "a1", name: "Sami" },
  { id: "a2", name: "Leïla" },
  { id: null, name: "Visiteur" },
];

/** 120 entries spread over different actions, people and (distinct) times, stored in a shuffled order. */
function entries(): AuditEntry[] {
  const made = Array.from({ length: 120 }, (_, index): AuditEntry => {
    const actor = actors[index % actors.length]!;
    return {
      id: `e${index}`,
      at: new Date(Date.UTC(2026, 0, 1) + index * 3_600_000).toISOString(),
      action: actions[(index * 7) % actions.length]!,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.id ? "agent" : "visitor",
      targetId: null,
      targetLabel: null,
      targetRef: null,
    };
  });
  return made.sort((a, b) => ((a.id.length * 31 + Number(a.id.slice(1)) * 17) % 13) - ((b.id.length * 31 + Number(b.id.slice(1)) * 17) % 13));
}

describe("CollectionAuditLogRepository", () => {
  let repository: CollectionAuditLogRepository;
  const stored = entries();

  beforeEach(async () => {
    repository = new CollectionAuditLogRepository(new MemoryDatabase());
    for (const entry of stored) await repository.record(entry);
  });

  const queries = [
    { page: 1, pageSize: 50 },
    { page: 3, pageSize: 50 },
    { page: 99, pageSize: 50 },
    { page: 2, pageSize: 7, actorId: "a2" },
    ...(Object.keys(AUDIT_CATEGORY_LABELS) as AuditCategory[]).map((category) => ({ page: 1, pageSize: 10, category })),
  ];

  it.each(queries)("pages in the database exactly like the domain rules: %o", async (query) => {
    const expected = pageAuditEntries(stored, query);
    const actual = await repository.page(query);
    expect(actual.entries).toEqual(expected.entries);
    expect({ total: actual.total, page: actual.page, pageSize: actual.pageSize }).toEqual({ total: expected.total, page: expected.page, pageSize: expected.pageSize });
    expect(actual.actors).toEqual([
      { id: "a2", name: "Leïla" },
      { id: "a1", name: "Sami" },
    ]);
  });

  it("purges only entries older than the cutoff", async () => {
    const cutoff = new Date(Date.UTC(2026, 0, 3));
    const older = stored.filter((entry) => entry.at < cutoff.toISOString()).length;
    expect(older).toBeGreaterThan(0);
    expect(await repository.purgeBefore(cutoff)).toBe(older);
    const remaining = await repository.page({ page: 1, pageSize: 500 });
    expect(remaining.total).toBe(stored.length - older);
    expect(remaining.entries.every((entry) => entry.at >= cutoff.toISOString())).toBe(true);
  });
});
