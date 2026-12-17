/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `CountEachRepository.countEach` over the index. With a group (the cases are the values of a field of the document):
 * one aggregate over the documents the criteria select, grouped by it (`terms`), each case's count its group's — the
 * criteria's conditions read once, where one count per case ran them again each time (on Orama, a folded `*text*`
 * pattern over every document). Without: one count per case, the criteria and the case together, side by side.
 *
 * Only a field's terms (measured, docs/search.md): a filtered count per case (`Measure.filtered`) reads, on Orama,
 * every document its condition matches — slower than the counts; ranges of a value (the price buckets) and the
 * elements of a nested list (the stock of a unit) answered no faster than the counts, on Orama nor on Elasticsearch.
 */
import { Measure } from 'wdc-persistence-domain';
import { EsCriterionTranslator as T, type DocQuery, type EsQuery } from 'wdc-persistence-elastic';

/** The count of each case's condition among the documents of `where` (a case without a condition: every one). */
export async function countEachOver<B, K extends string>(
  documents: DocQuery<B>,
  where: EsQuery | null,
  cases: { readonly [P in K]: EsQuery | null },
  /** The document's field the cases are the values of. */
  group?: string,
): Promise<Record<K, number>> {
  const keys = Object.keys(cases) as K[];
  if (keys.length === 0) return {} as Record<K, number>;
  if (group === undefined) {
    const counts = await Promise.all(keys.map((key) => documents.fetchCount(T.and([where, cases[key]]))));
    return Object.fromEntries(keys.map((key, i) => [key, counts[i]!])) as Record<K, number>;
  }
  const rows = await documents.aggregate({ where, groupBy: { value: group }, measures: { count: Measure.count() } });
  const counts = new Map(rows.map((row) => [String(row.value), Number(row.count)]));
  return Object.fromEntries(keys.map((key) => [key, counts.get(key) ?? 0])) as Record<K, number>;
}
