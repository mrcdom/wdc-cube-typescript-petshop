/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The rows of a list read over the index: the index answers the keys of the slice, in the order, and SQL the rows by
 * key, with the projection asked for — so a document keeps only what the list searches, filters and orders by, and
 * what a row shows comes from the source of truth (as the SQL repository reads it). A row deleted between the two
 * reads is left out.
 */

/** Whether a projection asks for the key alone (the index has it: no read from SQL); `null` asks for the default row. */
export function asksKeyOnly(projection: object | null | undefined): boolean {
  return projection != null && Object.entries(projection).every(([name, value]) => name === 'id' || value === undefined);
}

/** The rows of `ids`, in their order: `read` loads them by key (none asked: no read); a key not found is left out. */
export async function rowsByKey<E extends { id?: number | null }>(ids: readonly number[], read: (ids: readonly number[]) => Promise<E[]>): Promise<E[]> {
  if (ids.length === 0) return [];
  const found = await read(ids);
  const byId = new Map(found.map((row) => [row.id!, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
