/*
 * The search side of a store (`PETSHOP_SEARCH`): it lives beside the database, so the APIs over a store share it.
 *
 * - `orama`: an index in memory of its own. Before its first start it replays the run's recorded Orama build
 *   (`prepared.ts`) into its own executor: the start finds it full, as the store's database (a copy of the image)
 *   finds the seed; its writes change that executor only.
 * - `elastic`: indexes of its own on `PETSHOP_ES_URL`, under a prefix of its own (every index of the prefix deleted
 *   after the test). Over PostgreSQL, before its first start it clones the run's template indexes (built once with
 *   the template database, write-blocked): the physical index behind each template alias, cloned with the store's
 *   alias. Elsewhere (PGlite) its start builds them.
 * - `none`: everything over SQL.
 */
import { Client as EsClient } from '@elastic/elasticsearch';
import type { SearchBackend } from 'petshop-backend-domain';
import { oramaSearch, type PetshopSearchBackend } from 'petshop-backend-search';
import { elasticSearch, indexAlias, indexVersion, physicalIndex } from 'petshop-backend-search/node';
import { afterAll } from 'vitest';
import { afterTest } from './cleanups';
import { ES_KEYS, readRecording, replay, type RecordedWrite } from './prepared';
import { BACKEND, prepared, SEARCH } from './project';

const ES_URL = process.env['PETSHOP_ES_URL'];
const tag = `${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
let esClient: EsClient | undefined;
let esCount = 0;

/** Every physical index of a prefix (behind an alias or not). */
async function esIndicesOf(client: EsClient, prefix: string): Promise<string[]> {
  return Object.keys(await client.indices.get({ index: `${prefix}*`, features: ['aliases'] }));
}

/** Deletes every index of a prefix. */
export async function deleteEsIndices(client: EsClient, prefix: string): Promise<void> {
  const names = await esIndicesOf(client, prefix);
  if (names.length > 0) await client.indices.delete({ index: names, ignore_unavailable: true });
}

let recording: Promise<readonly RecordedWrite[]> | undefined;

/** A side whose first start (and any write or build before it) waits for `fill`, made once. */
function filledFirst(side: PetshopSearchBackend, fill: () => Promise<void>): SearchBackend {
  let filled: Promise<void> | undefined;
  const first = () => (filled ??= fill());
  return {
    engine: side.engine,
    facts: side.facts,
    open: (repo) => side.open(repo),
    ready: async (repo) => {
      await first();
      return side.ready(repo);
    },
    changed: async (repo, changes) => {
      await first();
      return side.changed(repo, changes);
    },
    rebuild: async (repo) => {
      await first();
      return side.rebuild(repo);
    },
    probe: () => side.probe(),
  };
}

/** The Orama side of a store: the run's build replayed into its own executor. */
function oramaSide(): SearchBackend {
  const side = oramaSearch();
  return filledFirst(side, async () => replay(side.executor, await (recording ??= readRecording(prepared('oramaBuild')))));
}

/** The Elasticsearch side of a store: indexes of its own, cloned from the template's over PostgreSQL. */
function elasticSide(): SearchBackend {
  if (!ES_URL) throw new Error('PETSHOP_SEARCH=elastic requires PETSHOP_ES_URL');
  const client = (esClient ??= new EsClient({ node: ES_URL }));
  const prefix = `petshop-t-${tag}-${++esCount}-`;
  const side = elasticSearch({ client, indexPrefix: prefix });
  let cloning: Promise<void> | undefined;
  afterTest(async () => {
    // a clone still running would create its index after the deletion
    await cloning?.catch(() => undefined);
    await deleteEsIndices(client, prefix);
  });
  if (BACKEND !== 'pg' && BACKEND !== 'nest-pg') return side;
  const clone = async () => {
    const template = prepared('esTemplate');
    const version = indexVersion();
    await Promise.all(
      ES_KEYS.map(async (key) => {
        const [source] = Object.keys(await client.indices.getAlias({ name: indexAlias(template, key) }));
        await client.indices.clone({
          index: source!,
          target: physicalIndex(prefix, key, version, Date.now()),
          settings: { 'index.blocks.write': false } as never,
          aliases: { [indexAlias(prefix, key)]: {} },
        });
      }),
    );
  };
  return filledFirst(side, () => (cloning = clone()));
}

/** A new search side of the run's kind (`undefined`: none). */
export function newSearch(): SearchBackend | undefined {
  switch (SEARCH) {
    case 'none':
      return undefined;
    case 'orama':
      return oramaSide();
    case 'elastic':
      return elasticSide();
  }
}

afterAll(async () => {
  // the stores' indexes a test left (one that timed out while a build of its own still ran past its cleanup)
  if (esClient) await deleteEsIndices(esClient, `petshop-t-${tag}-`).catch(() => undefined);
  await esClient?.close();
});
