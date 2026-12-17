/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * After a full build written over the index in place (Orama; a unit created, on any engine): the documents of the rows
 * no longer there are deleted. Every key written is in the index, so there are some only when the index holds more
 * documents than the keys; then its keys are read in their order (a `stream` over a point in time) and the
 * others deleted in one `bulk` — no query naming every key (a `terms` takes up to 65 536). On Elasticsearch a build
 * fills a new index behind the alias instead, which holds only what was written.
 */
import { ProjectionValues, RowCap } from 'wdc-persistence-domain';
import type { DocQuery } from 'wdc-persistence-elastic';

const PV = ProjectionValues.INSTANCE;

/** Deletes the documents whose key is not in `ids` (all of them written just now). */
export async function dropAbsent<B extends { id?: number }>(documents: DocQuery<B>, ids: readonly number[]): Promise<void> {
  const count = await documents.fetchCount(null);
  if (count <= ids.length) return;
  const keep = new Set(ids);
  const gone: number[] = [];
  const keys = documents.stream({ id: PV.i64 } as B, null, {
    orderBy: [documents.field('id').asc()],
    max: count,
    batch: Math.min(RowCap.MAX_BATCH, 10_000),
  });
  for await (const doc of keys) if (!keep.has(doc.id!)) gone.push(doc.id!);
  if (gone.length > 0)
    await documents.bulk(
      gone.map((id) => ({ delete: id })),
      { refresh: true },
    );
}
