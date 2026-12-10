/*
 * O SQL por dentro: o esquema das migrações bate com o mapeamento das tabelas (`TABLES`), as colunas de tradução
 * guardam o que a memória guardaria, e a demonstração conta as alterações e restaura.
 */
import { describe, expect, it } from 'vitest';
import { COLLECTION_NAMES, SpeciesCriteria, type Locale, type PetshopData } from 'petshop-backend-domain';
import { SQL_TYPE, SqlBackend, TABLES } from 'petshop-backend-sql';
import { backendOn, newStore, SqlStore, TODAY } from '../support/backends';

async function open() {
  const store = newStore() as SqlStore;
  const backend = backendOn(store) as SqlBackend;
  await backend.ready();
  const as = (locale: Locale): PetshopData => backend.open({ locale, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
  const query = async (text: string, params: unknown[] = []) => (await backend.connections.query(text, params)).rows as Record<string, unknown>[];
  return { store, backend, as, query };
}

/** Nome do tipo como o `information_schema` o diz. */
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

describe('esquema', () => {
  it('cada coleção tem a sua tabela, com as colunas e os tipos do mapeamento; texto em COLLATE "C"', async () => {
    const { query } = await open();
    const rows = await query(
      `SELECT table_name, column_name, data_type, collation_name FROM information_schema.columns WHERE table_schema = current_schema() ORDER BY table_name, ordinal_position`,
    );
    for (const name of COLLECTION_NAMES) {
      const columns = rows.filter((r) => r['table_name'] === name);
      const mapped = TABLES[name].specs.map((s) => [s.column, INFO_TYPE[SQL_TYPE[s.type]]]);
      const extra = name === 'especies' ? [['pos', 'bigint']] : [];
      expect(columns.map((c) => [c['column_name'], c['data_type']]).sort(), name).toEqual([...mapped, ...extra].sort());
      for (const c of columns.filter((c) => c['data_type'] === 'text')) expect(c['collation_name'], `${name}.${String(c['column_name'])}`).toBe('C');
    }
  });

  it('as migrações estão aplicadas; uma 2ª partida sobre o mesmo banco não carrega de novo', async () => {
    const { store, as, query } = await open();
    expect((await query(`SELECT version FROM schema_migrations ORDER BY version`)).map((r) => r['version'])).toEqual([1, 2]);
    const data = as('pt-BR');
    await data.transactions.required(async () => data.pets.save({ ...(await data.pets.fetchById(1))!, name: 'Mantido' }));
    const again = new SqlBackend({ pool: store.pool, today: () => '2027-01-01' });
    await again.ready();
    expect((await again.demo.state()).anchor).toBe(TODAY);
    expect((await again.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null }).pets.fetchById(1))?.name).toBe('Mantido');
  });
});

describe('colunas de tradução', () => {
  it('gravar em pt-BR muda só name_pt; registro novo em it-IT grava name e name_it', async () => {
    const { as, query } = await open();
    const [before] = await query(`SELECT name, name_pt, name_it FROM especies WHERE id = 'cao'`);
    await as('pt-BR').transactions.required(() => as('pt-BR').species.update({ id: 'cao', name: 'Cachorro' }));
    expect(await query(`SELECT name, name_pt, name_it FROM especies WHERE id = 'cao'`)).toEqual([{ ...before, name_pt: 'Cachorro' }]);
    // regravar sem mudar o texto não copia a reserva para a coluna do idioma
    const italian = as('it-IT');
    await italian.transactions.required(async () => italian.services.save({ ...(await italian.services.fetchById(1))! }));
    const service = await italian.transactions.required(() =>
      italian.services.create({ category: 'banho', name: 'Bagno al cioccolato', minutes: 30, prices: { P: 1, M: 1, G: 1, GG: 1 }, color: '#000000' }),
    );
    expect(await query(`SELECT name, name_pt, name_it FROM servicos WHERE id = $1`, [service.id])).toEqual([
      { name: 'Bagno al cioccolato', name_pt: null, name_it: 'Bagno al cioccolato' },
    ]);
  });

  it('texto gerado pela API com as colunas é gravado como veio', async () => {
    const { as, query } = await open();
    await as('pt-BR').transactions.required(() =>
      as('pt-BR').species.save({ id: 'anfibio', name: 'Amphibian', name_pt: 'Anfíbio', name_it: 'Anfibio' } as never),
    );
    expect(await query(`SELECT name, name_pt, name_it FROM especies WHERE id = 'anfibio'`)).toEqual([
      { name: 'Amphibian', name_pt: 'Anfíbio', name_it: 'Anfibio' },
    ]);
    expect((await as('pt-BR').species.fetchById('anfibio'))?.name).toBe('Anfíbio');
    // a espécie nova vai para o fim (ordem de inclusão), não para a ordem alfabética da chave
    expect((await as('pt-BR').species.list(new SpeciesCriteria())).at(-1)?.id).toBe('anfibio');
  });

  it('itens de listas jsonb guardam as traduções dentro do JSON', async () => {
    const { query } = await open();
    const [visit] = await query(`SELECT events FROM atendimentos WHERE id = 1`);
    const events = visit!['events'] as Record<string, unknown>[];
    expect(Object.keys(events[0]!)).toEqual(expect.arrayContaining(['note', 'note_pt', 'note_it']));
  });
});

describe('demonstração', () => {
  it('conta as linhas alteradas (não as da carga) e restaurar volta à semente', async () => {
    const { backend, as, query } = await open();
    expect(await backend.demo.storage()).toEqual({ changes: 0, blobBytes: 0 });
    const data = as('pt-BR');
    const pet = (await data.pets.fetchById(1))!;
    await data.transactions.required(async () => {
      await data.pets.save({ ...pet, name: 'Outro' });
      await data.pets.save({ ...pet, name: 'Outro ainda' });
      await data.files.put({ id: 1, type: 'text/plain', data: new TextEncoder().encode('abc').buffer as ArrayBuffer });
    });
    expect(await backend.demo.storage()).toEqual({ changes: 1, blobBytes: 3 });
    expect(await query(`SELECT collection, key FROM demo_change`)).toEqual([{ collection: 'pets', key: '1' }]);
    const counts = await backend.demo.counts();
    await data.transactions.required(async () =>
      data.customers.create({ ...(await data.customers.fetchById(1))!, id: undefined, cpf: '529.982.247-25' } as never),
    );
    expect((await backend.demo.counts()).tutores).toBe(counts.tutores + 1);
    await data.transactions.required(() => backend.demo.restore());
    expect(await backend.demo.storage()).toEqual({ changes: 0, blobBytes: 0 });
    expect(await backend.demo.counts()).toEqual(counts);
    expect((await data.pets.fetchById(1))?.name).toBe(pet.name);
    // a sequência recomeça depois da semente
    const created = await data.transactions.required(async () =>
      data.customers.create({ ...(await data.customers.fetchById(1))!, id: undefined, cpf: '529.982.247-25' } as never),
    );
    expect(created.id).toBe(counts.tutores + 1);
  });
});
