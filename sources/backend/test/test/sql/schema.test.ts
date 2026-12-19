/*
 * SQL from the inside: the migrations' schema matches the table mapping (`TABLES`), each language reads and writes its
 * translation column, and the demo counts the committed changes and restores.
 */
import { describe, expect, it } from 'vitest';
import { COLLECTION_NAMES, fetchAll, SpeciesCriteria, type Locale, type PetshopRepo, type Service, type Visit, type VisitEvent } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { sharedData } from 'petshop-backend-business';
import { SQL_TYPE, TABLES } from 'petshop-backend-persistence';
import { backendOn, newStore, TODAY } from '../support/backends';

const PV = ProjectionValues.INSTANCE;

async function open() {
  const store = newStore();
  const backend = backendOn(store);
  await backend.ready();
  const as = (locale: Locale): PetshopRepo => backend.open({ locale, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
  const query = async (text: string, params: unknown[] = []) => (await backend.executor.query(text, params)).rows as Record<string, unknown>[];
  return { store, backend, as, query };
}

/** Type name as `information_schema` reports it. */
const INFO_TYPE: Record<string, string> = {
  bigint: 'bigint',
  text: 'text',
  integer: 'integer',
  'double precision': 'double precision',
  boolean: 'boolean',
  date: 'date',
  'timestamp(0)': 'timestamp without time zone',
  jsonb: 'jsonb',
};

describe('schema', () => {
  it('each collection has its table, with the mapping\'s columns and types; text in COLLATE "C"', async () => {
    const { query } = await open();
    const rows = await query(
      `SELECT table_name, column_name, data_type, collation_name, is_generated FROM information_schema.columns WHERE table_schema = current_schema() ORDER BY table_name, ordinal_position`,
    );
    for (const name of COLLECTION_NAMES) {
      const columns = rows.filter((r) => r['table_name'] === name);
      const mapped = TABLES[name].specs.filter((s) => !s.child).map((s) => [s.column, INFO_TYPE[SQL_TYPE[s.type]]]);
      // species: the insertion order; products: the stock totals the levels' writes keep (not a field of the record);
      // products and categories: the search texts the database generates (migration 6)
      const searched = (...columns: string[]) => columns.map((c) => [`${c}_search`, 'text']);
      const extra =
        name === 'species'
          ? [['pos', 'bigint']]
          : name === 'products'
            ? [['stock_total', 'integer'], ['minimum_total', 'integer'], ...searched('name', 'name_pt', 'name_it', 'sku', 'ean')]
            : name === 'categories'
              ? searched('name', 'name_pt', 'name_it')
              : [];
      // compared as "column type" texts, sorted as strings
      const actual = columns.map((c) => `${c['column_name'] as string} ${c['data_type'] as string}`);
      expect(actual.sort(), name).toEqual([...mapped, ...extra].map(([column, type]) => `${column} ${type}`).sort());
      const generated = columns.filter((c) => c['is_generated'] === 'ALWAYS').map((c) => c['column_name'] as string);
      expect(generated.sort(), name).toEqual(
        extra
          .filter(([column]) => column!.endsWith('_search'))
          .map(([column]) => column!)
          .sort(),
      );
      for (const c of columns.filter((c) => c['data_type'] === 'text')) expect(c['collation_name'], `${name}.${String(c['column_name'])}`).toBe('C');
    }
  });

  it('the searched texts have trigram indexes of the folded text, which a folded pattern uses', async () => {
    const { query } = await open();
    const indexes = await query(`SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND indexname LIKE '%\\_folded' ORDER BY indexname`);
    expect(indexes.map((r) => r['indexname'])).toEqual([
      'customer_phones_phone_folded',
      'customers_cpf_folded',
      'customers_email_folded',
      'customers_name_folded',
      'pets_name_folded',
      'supplier_contacts_name_folded',
      'suppliers_cnpj_folded',
      'suppliers_name_folded',
      'users_name_folded',
    ]);
    // the seed's tables are small, so the planner would read them whole: the index is asked for to show it matches
    await query('SET enable_seqscan = off');
    try {
      const plan = await query(`EXPLAIN SELECT id FROM customers WHERE wdc_fold(name) LIKE wdc_fold($1)`, ['%conceição%']);
      expect(plan.map((r) => r['QUERY PLAN']).join('\n')).toContain('customers_name_folded');
    } finally {
      await query('RESET enable_seqscan');
    }
  });

  it('the migrations are applied; a 2nd startup on the same database does not load again', async () => {
    const { store, as, query } = await open();
    expect((await query(`SELECT version FROM schema_migrations ORDER BY version`)).map((r) => r['version'])).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const repo = as('pt-BR');
    await repo.transactions.required(async () => repo.pets.update({ id: 1, name: 'Kept' }));
    const again = backendOn(store, '2027-01-01');
    await again.ready();
    expect((await again.demo.state()).anchor).toBe(TODAY);
    expect((await again.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null }).pets.fetchById(1))?.name).toBe('Kept');
  });
});

describe('translation columns', () => {
  it('each language reads its own column, or the default (English); a text criterion compares in the context language', async () => {
    const { as, query } = await open();
    await query(`UPDATE species SET name = 'Dog', name_pt = 'Cão', name_it = 'Cane' WHERE id = 'dog'`);
    await query(`UPDATE species SET name = 'Cat', name_pt = 'Gato', name_it = NULL WHERE id = 'cat'`);
    expect(await as('en-US').species.fetchById('dog')).toEqual({ id: 'dog', name: 'Dog' });
    expect(await as('pt-BR').species.fetchById('dog')).toEqual({ id: 'dog', name: 'Cão' });
    expect(await as('it-IT').species.fetchById('dog')).toEqual({ id: 'dog', name: 'Cane' });
    // no Italian: the English one
    expect((await as('it-IT').species.fetchById('cat'))?.name).toBe('Cat');
    expect(await as('it-IT').species.count(new SpeciesCriteria().name().eq('Cat'))).toBe(1);
    expect(await as('pt-BR').species.count(new SpeciesCriteria().name().eq('Cat'))).toBe(0);
  });

  it('saving in pt-BR changes only name_pt; a new record in it-IT saves name and name_it', async () => {
    const { as, query } = await open();
    const [before] = await query(`SELECT name, name_pt, name_it FROM species WHERE id = 'dog'`);
    await as('pt-BR').transactions.required(() => as('pt-BR').species.update({ id: 'dog', name: 'Cachorro' }));
    expect(await query(`SELECT name, name_pt, name_it FROM species WHERE id = 'dog'`)).toEqual([{ ...before, name_pt: 'Cachorro' }]);
    // resaving without changing the text does not copy the fallback into the language column
    const italian = as('it-IT');
    const [first] = await query(`SELECT name, name_pt, name_it FROM services WHERE id = 1`);
    await italian.transactions.required(async () => {
      const stored = (await italian.services.fetchById(1))!;
      await italian.services.update({ ...stored }, stored);
    });
    expect(await query(`SELECT name, name_pt, name_it FROM services WHERE id = 1`)).toEqual([first]);
    const service: Service = { category: 'bath', name: 'Bagno al cioccolato', minutes: 30, prices: { S: 1, M: 1, L: 1, XL: 1 }, color: '#000000' };
    await italian.transactions.required(() => italian.services.insert(service));
    expect(await query(`SELECT name, name_pt, name_it FROM services WHERE id = $1`, [service.id])).toEqual([
      { name: 'Bagno al cioccolato', name_pt: null, name_it: 'Bagno al cioccolato' },
    ]);
  });

  it('a new record writes the language column and the default; it goes to the end of the insertion order', async () => {
    const { as, query } = await open();
    await as('pt-BR').transactions.required(() => as('pt-BR').species.insert({ id: 'amphibian', name: 'Anfíbio' }));
    expect(await query(`SELECT name, name_pt, name_it FROM species WHERE id = 'amphibian'`)).toEqual([{ name: 'Anfíbio', name_pt: 'Anfíbio', name_it: null }]);
    expect((await as('it-IT').species.fetchById('amphibian'))?.name).toBe('Anfíbio');
    // the new species goes to the end (insertion order), not to the key's alphabetical order
    expect((await fetchAll(as('pt-BR').species, new SpeciesCriteria())).at(-1)?.id).toBe('amphibian');
  });

  it('text produced by the API in the three languages is saved as it came (a visit event note)', async () => {
    const { as, query } = await open();
    const pt = as('pt-BR');
    const projection: Visit = { id: PV.i64, events: PV.singletonList({ at: PV.str, status: 'scheduled', user: { id: PV.i64 }, note: PV.str }) };
    const visit = (await pt.visits.fetchById(1, projection))!;
    const moved: VisitEvent = { at: `${TODAY}T11:30`, status: 'confirmed', user: { id: 1 }, noteTexts: { en: 'Moved', pt: 'Remarcada', it: 'Spostata' } };
    await pt.transactions.required(() => pt.visits.update({ ...visit, events: [...visit.events!, moved] }, visit, projection));
    const position = visit.events!.length + 1;
    expect(await query(`SELECT note, note_pt, note_it FROM visit_events WHERE visit_id = 1 AND pos = $1`, [position])).toEqual([
      { note: 'Moved', note_pt: 'Remarcada', note_it: 'Spostata' },
    ]);
  });

  it('child table items keep their translation columns', async () => {
    const { query } = await open();
    const [event] = await query(`SELECT note, note_pt, note_it FROM visit_events WHERE visit_id = 1 AND pos = 1`);
    expect(Object.keys(event!)).toEqual(['note', 'note_pt', 'note_it']);
    expect(event!['note_pt']).not.toBeNull();
  });
});

describe('demo', () => {
  it('only what was committed counts as a change', async () => {
    const { backend, as, query } = await open();
    const repo = as('pt-BR');
    const before = (await repo.units.fetchById(1))!;
    await expect(
      repo.transactions.required(async () => {
        await repo.units.update({ ...before, name: 'Changed' }, before);
        throw new Error('failed midway');
      }),
    ).rejects.toThrow('failed midway');
    expect(await backend.demo.storage()).toEqual({ changes: 0, blobBytes: 0 });
    expect((await repo.units.fetchById(1))?.name).toBe(before.name);
    await repo.transactions.required(() => repo.units.update({ ...before, name: 'Committed' }, before));
    expect(await query(`SELECT collection, key FROM demo_change`)).toEqual([{ collection: 'units', key: '1' }]);
  });

  it('counts the changed rows (not the loaded ones) and restore goes back to the seed', async () => {
    const { backend, as, query } = await open();
    expect(await backend.demo.storage()).toEqual({ changes: 0, blobBytes: 0 });
    const repo = as('pt-BR');
    const pet = (await repo.pets.fetchById(1))!;
    await repo.transactions.required(async () => {
      await repo.pets.update({ ...pet, name: 'Other' }, pet);
      await repo.pets.update({ ...pet, name: 'Other again' }, pet);
      await repo.files.put({ id: 1, type: 'text/plain', data: new TextEncoder().encode('abc').buffer as ArrayBuffer });
    });
    expect(await backend.demo.storage()).toEqual({ changes: 1, blobBytes: 3 });
    expect(await query(`SELECT collection, key FROM demo_change`)).toEqual([{ collection: 'pets', key: '1' }]);
    const counts = await backend.demo.counts();
    await repo.transactions.required(async () =>
      repo.customers.insert({ ...(await repo.customers.fetchById(1, sharedData.customerRecordProjection()))!, id: undefined, cpf: '529.982.247-25' }),
    );
    expect((await backend.demo.counts()).customers).toBe(counts.customers + 1);
    await repo.transactions.required(() => backend.demo.restore());
    expect(await backend.demo.storage()).toEqual({ changes: 0, blobBytes: 0 });
    expect(await backend.demo.counts()).toEqual(counts);
    expect((await repo.pets.fetchById(1))?.name).toBe(pet.name);
    // the sequence restarts after the seed
    const created = { ...(await repo.customers.fetchById(1, sharedData.customerRecordProjection()))!, id: undefined, cpf: '529.982.247-25' };
    await repo.transactions.required(() => repo.customers.insert(created));
    expect(created.id).toBe(counts.customers + 1);
  });
});
