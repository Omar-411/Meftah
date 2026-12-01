export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string; readonly fields?: Readonly<Record<string, string>> };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });

export const fail = (error: string, fields?: Record<string, string>): Result<never> => ({
  ok: false,
  error,
  fields,
});

export interface Page<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

export function pageCount(page: Pick<Page<unknown>, "total" | "pageSize">): number {
  return Math.max(1, Math.ceil(page.total / page.pageSize));
}

/** One page of `items` (1-based). An out-of-range page is clamped to the first/last one, so a stale link still shows rows. */
export function paginate<T>(items: readonly T[], page: number, pageSize: number): Page<T> {
  const size = Math.max(1, Math.floor(pageSize) || 1);
  const last = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), last);
  return { items: items.slice((current - 1) * size, current * size), total: items.length, page: current, pageSize: size };
}
