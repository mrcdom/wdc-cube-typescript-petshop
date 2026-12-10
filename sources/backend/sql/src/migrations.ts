/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O esquema SQL (PostgreSQL), em migrações versionadas: cada uma é uma lista de comandos (um por vez: o PGlite e o
 * protocolo estendido do `pg` não aceitam vários comandos com parâmetros), aplicada numa transação por `migrate`.
 * A versão aplicada fica em `schema_migrations`.
 *
 * Decisões (ver também `tables.ts`):
 *
 * - **Uma tabela por coleção**, com uma coluna por campo; a chave numérica é `bigint` com sequência própria
 *   (`<tabela>_id_seq`); o estoque tem chave composta (produto × unidade); as espécies, chave textual e uma coluna
 *   `pos` (identidade) que guarda a ordem de inclusão, a ordem da tabela na memória.
 * - **Listas e objetos aninhados em `jsonb`**, não em tabelas filhas: itens e pagamentos das vendas, eventos dos
 *   atendimentos, movimentos do caixa, pesos, telefones, contatos, relações das categorias, preços por porte... Os
 *   critérios do núcleo não filtram por nenhum campo deles (o único critério sobre lista, `usuarios.unitId`, é um
 *   `jsonb_array_elements`), os serviços sempre os leem e gravam com o registro inteiro, e a ordem e o formato dos
 *   itens voltam intactos. Tabelas filhas só custariam junções e regravações.
 * - **Texto `COLLATE "C"`**: ordena e compara por código, como a memória, qualquer que seja o locale do servidor.
 * - **Chaves estrangeiras** só onde o núcleo garante a integridade antes de apagar (pets → tutor, vacinas e prontuário
 *   → pet, atendimentos → pet, estoque → produto, produto → categoria e fornecedor, vendas → tutor e caixa...). Onde a
 *   memória deixa a referência órfã (usuário apagado com atendimentos passados, produto apagado com movimentos,
 *   indicação de um tutor apagado), não há chave estrangeira. A senha cai junto com o usuário (`ON DELETE CASCADE`).
 * - **Índices** nos campos que os critérios filtram.
 * - **Arquivos:** o registro em `arquivos`, o conteúdo em `arquivos_conteudo` (`bytea`).
 * - **Controle da demonstração:** `demo_meta` (âncora, versão da semente, configuração) e `demo_change` (as linhas
 *   alteradas depois da carga, por coleção e chave: o "tamanho do diário" de `/_demo/estado`), mantida por gatilhos
 *   de comando (com tabelas de transição) que se calam durante a carga (`petshop.seeding = on`).
 */
import type { CollectionName } from 'petshop-backend-domain';
import type { SqlExecutor } from 'wdc-framework-sql';
import { LOAD_ORDER } from './tables';

/** Uma migração: versão, nome e comandos. */
export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly statements: readonly string[];
}

const C = 'COLLATE "C"';

/** Sequência da chave numérica de uma tabela. */
const seq = (table: string) => [`CREATE SEQUENCE ${table}_id_seq`];
const ownSeq = (table: string) => `ALTER SEQUENCE ${table}_id_seq OWNED BY ${table}.id`;
const idColumn = (table: string) => `id bigint NOT NULL DEFAULT nextval('${table}_id_seq') PRIMARY KEY`;

const SCHEMA: string[] = [
  ...seq('unidades'),
  `CREATE TABLE unidades (
    ${idColumn('unidades')},
    name text ${C} NOT NULL,
    city text ${C} NOT NULL,
    state text ${C} NOT NULL,
    lat double precision NOT NULL,
    long double precision NOT NULL,
    hours jsonb NOT NULL,
    holidays jsonb NOT NULL,
    monthly_goal integer NOT NULL
  )`,

  ...seq('usuarios'),
  `CREATE TABLE usuarios (
    ${idColumn('usuarios')},
    name text ${C} NOT NULL,
    login text ${C} NOT NULL,
    profile text ${C} NOT NULL,
    unit_ids jsonb NOT NULL,
    initials text ${C} NOT NULL,
    hue integer NOT NULL
  )`,
  `CREATE INDEX usuarios_login ON usuarios (login)`,

  ...seq('senhas'),
  `CREATE TABLE senhas (
    ${idColumn('senhas')} REFERENCES usuarios (id) ON DELETE CASCADE,
    hash text ${C} NOT NULL
  )`,

  `CREATE TABLE especies (
    id text ${C} NOT NULL PRIMARY KEY,
    pos bigint GENERATED ALWAYS AS IDENTITY,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C}
  )`,

  ...seq('racas'),
  `CREATE TABLE racas (
    ${idColumn('racas')},
    species_id text ${C} NOT NULL REFERENCES especies (id),
    "group" text ${C} NOT NULL,
    group_pt text ${C},
    group_it text ${C},
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    size text ${C}
  )`,
  `CREATE INDEX racas_species ON racas (species_id)`,

  ...seq('tutores'),
  `CREATE TABLE tutores (
    ${idColumn('tutores')},
    name text ${C} NOT NULL,
    cpf text ${C} NOT NULL,
    phones jsonb NOT NULL,
    email text ${C} NOT NULL,
    cep text ${C} NOT NULL,
    address text ${C} NOT NULL,
    referred_by bigint,
    marketing boolean NOT NULL,
    balance integer NOT NULL,
    created_at timestamp(0) NOT NULL,
    unit_id bigint NOT NULL REFERENCES unidades (id)
  )`,
  `CREATE INDEX tutores_unit ON tutores (unit_id)`,
  `CREATE INDEX tutores_cpf ON tutores (cpf)`,
  `CREATE INDEX tutores_email ON tutores (email)`,
  `CREATE INDEX tutores_referred_by ON tutores (referred_by)`,

  ...seq('pets'),
  `CREATE TABLE pets (
    ${idColumn('pets')},
    customer_id bigint NOT NULL REFERENCES tutores (id),
    name text ${C} NOT NULL,
    species_id text ${C} NOT NULL REFERENCES especies (id),
    breed_id bigint REFERENCES racas (id),
    size text ${C} NOT NULL,
    sex text ${C} NOT NULL,
    coat text ${C} NOT NULL,
    coat_pt text ${C},
    coat_it text ${C},
    birth date,
    neutered boolean NOT NULL,
    weights jsonb NOT NULL,
    photo_ids jsonb NOT NULL,
    main_photo_id bigint,
    father_id bigint REFERENCES pets (id),
    mother_id bigint REFERENCES pets (id),
    allergies text ${C} NOT NULL,
    allergies_pt text ${C},
    allergies_it text ${C}
  )`,
  `CREATE INDEX pets_customer ON pets (customer_id)`,
  `CREATE INDEX pets_species ON pets (species_id)`,
  `CREATE INDEX pets_breed ON pets (breed_id)`,
  `CREATE INDEX pets_father ON pets (father_id)`,
  `CREATE INDEX pets_mother ON pets (mother_id)`,

  ...seq('vacinas'),
  `CREATE TABLE vacinas (
    ${idColumn('vacinas')},
    pet_id bigint NOT NULL REFERENCES pets (id),
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    date date NOT NULL,
    batch text ${C} NOT NULL,
    next date
  )`,
  `CREATE INDEX vacinas_pet ON vacinas (pet_id)`,
  `CREATE INDEX vacinas_next ON vacinas (next)`,

  ...seq('prontuario'),
  `CREATE TABLE prontuario (
    ${idColumn('prontuario')},
    pet_id bigint NOT NULL REFERENCES pets (id),
    date timestamp(0) NOT NULL,
    vet_id bigint NOT NULL,
    html text ${C} NOT NULL,
    html_pt text ${C},
    html_it text ${C},
    attachment_ids jsonb NOT NULL
  )`,
  `CREATE INDEX prontuario_pet ON prontuario (pet_id)`,

  ...seq('servicos'),
  `CREATE TABLE servicos (
    ${idColumn('servicos')},
    category text ${C} NOT NULL,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    minutes integer NOT NULL,
    prices jsonb NOT NULL,
    color text ${C} NOT NULL
  )`,

  ...seq('atendimentos'),
  `CREATE TABLE atendimentos (
    ${idColumn('atendimentos')},
    unit_id bigint NOT NULL REFERENCES unidades (id),
    pet_id bigint NOT NULL REFERENCES pets (id),
    service_ids jsonb NOT NULL,
    professional_id bigint NOT NULL,
    start timestamp(0) NOT NULL,
    "end" timestamp(0) NOT NULL,
    status text ${C} NOT NULL,
    notes text ${C} NOT NULL,
    notes_pt text ${C},
    notes_it text ${C},
    events jsonb NOT NULL
  )`,
  `CREATE INDEX atendimentos_unit_start ON atendimentos (unit_id, start)`,
  `CREATE INDEX atendimentos_pet ON atendimentos (pet_id)`,
  `CREATE INDEX atendimentos_professional ON atendimentos (professional_id, start)`,

  ...seq('categorias'),
  `CREATE TABLE categorias (
    ${idColumn('categorias')},
    parent_id bigint,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    attributes jsonb NOT NULL,
    attributes_pt jsonb,
    attributes_it jsonb,
    relations jsonb NOT NULL
  )`,
  `CREATE INDEX categorias_parent ON categorias (parent_id)`,

  ...seq('fornecedores'),
  `CREATE TABLE fornecedores (
    ${idColumn('fornecedores')},
    name text ${C} NOT NULL,
    cnpj text ${C} NOT NULL,
    contacts jsonb NOT NULL,
    lead_days integer NOT NULL
  )`,
  `CREATE INDEX fornecedores_cnpj ON fornecedores (cnpj)`,

  ...seq('produtos'),
  `CREATE TABLE produtos (
    ${idColumn('produtos')},
    sku text ${C} NOT NULL,
    ean text ${C} NOT NULL,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    line text ${C},
    line_pt text ${C},
    line_it text ${C},
    category_id bigint NOT NULL REFERENCES categorias (id),
    tags jsonb NOT NULL,
    price integer NOT NULL,
    cost integer NOT NULL,
    supplier_id bigint NOT NULL REFERENCES fornecedores (id),
    active boolean NOT NULL
  )`,
  `CREATE INDEX produtos_category ON produtos (category_id)`,
  `CREATE INDEX produtos_supplier ON produtos (supplier_id)`,
  `CREATE INDEX produtos_sku ON produtos (sku)`,
  `CREATE INDEX produtos_ean ON produtos (ean)`,

  `CREATE TABLE estoque (
    product_id bigint NOT NULL REFERENCES produtos (id),
    unit_id bigint NOT NULL REFERENCES unidades (id),
    quantity integer NOT NULL,
    minimum integer NOT NULL,
    batch text ${C} NOT NULL,
    expires date,
    PRIMARY KEY (product_id, unit_id)
  )`,
  `CREATE INDEX estoque_unit ON estoque (unit_id)`,

  ...seq('movimentos'),
  `CREATE TABLE movimentos (
    ${idColumn('movimentos')},
    product_id bigint NOT NULL,
    unit_id bigint NOT NULL REFERENCES unidades (id),
    kind text ${C} NOT NULL,
    quantity integer NOT NULL,
    at timestamp(0) NOT NULL,
    user_id bigint NOT NULL
  )`,
  `CREATE INDEX movimentos_product ON movimentos (product_id)`,
  `CREATE INDEX movimentos_unit_at ON movimentos (unit_id, at)`,

  ...seq('pedidos'),
  `CREATE TABLE pedidos (
    ${idColumn('pedidos')},
    supplier_id bigint NOT NULL REFERENCES fornecedores (id),
    unit_id bigint NOT NULL REFERENCES unidades (id),
    status text ${C} NOT NULL,
    items jsonb NOT NULL,
    created_at timestamp(0) NOT NULL
  )`,
  `CREATE INDEX pedidos_supplier ON pedidos (supplier_id)`,
  `CREATE INDEX pedidos_unit ON pedidos (unit_id)`,

  ...seq('caixas'),
  `CREATE TABLE caixas (
    ${idColumn('caixas')},
    unit_id bigint NOT NULL REFERENCES unidades (id),
    date date NOT NULL,
    opening integer NOT NULL,
    movements jsonb NOT NULL,
    closing integer,
    difference integer
  )`,
  `CREATE INDEX caixas_unit_date ON caixas (unit_id, date)`,

  ...seq('vendas'),
  `CREATE TABLE vendas (
    ${idColumn('vendas')},
    unit_id bigint NOT NULL REFERENCES unidades (id),
    cash_id bigint REFERENCES caixas (id),
    seller_id bigint NOT NULL,
    customer_id bigint REFERENCES tutores (id),
    status text ${C} NOT NULL,
    items jsonb NOT NULL,
    payments jsonb NOT NULL,
    total integer NOT NULL,
    at timestamp(0) NOT NULL
  )`,
  `CREATE INDEX vendas_unit_at ON vendas (unit_id, at)`,
  `CREATE INDEX vendas_at ON vendas (at)`,
  `CREATE INDEX vendas_cash ON vendas (cash_id)`,
  `CREATE INDEX vendas_customer ON vendas (customer_id)`,
  `CREATE INDEX vendas_status ON vendas (status)`,

  ...seq('campanhas'),
  `CREATE TABLE campanhas (
    ${idColumn('campanhas')},
    title text ${C} NOT NULL,
    title_pt text ${C},
    title_it text ${C},
    html text ${C} NOT NULL,
    html_pt text ${C},
    html_it text ${C},
    banner_id bigint,
    audience_filter text ${C} NOT NULL,
    recipient_ids jsonb NOT NULL,
    status text ${C} NOT NULL
  )`,

  ...seq('arquivos'),
  `CREATE TABLE arquivos (
    ${idColumn('arquivos')},
    name text ${C} NOT NULL,
    type text ${C} NOT NULL,
    size integer NOT NULL,
    created_at timestamp(0) NOT NULL,
    user_id bigint
  )`,
  `CREATE INDEX arquivos_user ON arquivos (user_id)`,
  `CREATE TABLE arquivos_conteudo (
    id bigint NOT NULL PRIMARY KEY,
    type text ${C} NOT NULL,
    data bytea NOT NULL
  )`,

  ...['unidades', 'usuarios', 'senhas', 'racas', 'tutores', 'pets', 'vacinas', 'prontuario', 'servicos', 'atendimentos', 'categorias',
    'fornecedores', 'produtos', 'movimentos', 'pedidos', 'caixas', 'vendas', 'campanhas', 'arquivos'].map(ownSeq),
];

/** A expressão da chave de uma linha (texto) na tabela de alterações. */
const KEY_TEXT: Partial<Record<CollectionName, string>> = { estoque: `product_id::text || '/' || unit_id::text` };

const DEMO: string[] = [
  `CREATE TABLE demo_meta (
    id integer NOT NULL PRIMARY KEY CHECK (id = 1),
    anchor date NOT NULL,
    seed_version integer NOT NULL,
    seed_ms integer NOT NULL,
    config jsonb NOT NULL
  )`,
  `CREATE TABLE demo_change (
    collection text ${C} NOT NULL,
    key text ${C} NOT NULL,
    PRIMARY KEY (collection, key)
  )`,
  // um gatilho por comando: grava as chaves tocadas (as tabelas de transição dão as linhas); calado na carga
  `CREATE FUNCTION demo_track() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    IF current_setting('petshop.seeding', true) = 'on' THEN
      RETURN NULL;
    END IF;
    IF TG_OP = 'DELETE' THEN
      EXECUTE format('INSERT INTO demo_change (collection, key) SELECT %L, %s FROM old_rows ON CONFLICT DO NOTHING', TG_TABLE_NAME, TG_ARGV[0]);
    ELSE
      EXECUTE format('INSERT INTO demo_change (collection, key) SELECT %L, %s FROM new_rows ON CONFLICT DO NOTHING', TG_TABLE_NAME, TG_ARGV[0]);
    END IF;
    RETURN NULL;
  END
  $$`,
  ...LOAD_ORDER.flatMap((table) => {
    const key = (KEY_TEXT[table] ?? 'id::text').replaceAll("'", "''");
    return [
      `CREATE TRIGGER ${table}_track_insert AFTER INSERT ON ${table} REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION demo_track('${key}')`,
      `CREATE TRIGGER ${table}_track_update AFTER UPDATE ON ${table} REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION demo_track('${key}')`,
      `CREATE TRIGGER ${table}_track_delete AFTER DELETE ON ${table} REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION demo_track('${key}')`,
    ];
  }),
];

/** As migrações, em ordem. */
export const MIGRATIONS: readonly Migration[] = [
  { version: 1, name: 'esquema', statements: SCHEMA },
  { version: 2, name: 'controle da demonstração', statements: DEMO },
];

/** Chave da trava (`pg_advisory_xact_lock`) que serializa migração e carga entre processos. */
export const SCHEMA_LOCK = 7_211_946;

/**
 * Aplica as migrações que faltam. Roda na transação corrente (quem chama abre uma: `TransactionService.required`),
 * sob a trava `SCHEMA_LOCK`, de modo que dois processos que partem juntos não migram duas vezes. Devolve as versões
 * aplicadas.
 */
export async function migrate(executor: SqlExecutor): Promise<number[]> {
  await executor.query(`SELECT pg_advisory_xact_lock(${SCHEMA_LOCK})`, []);
  await executor.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`,
    [],
  );
  const { rows } = await executor.query(`SELECT coalesce(max(version), 0) AS version FROM schema_migrations`, []);
  const current = Number(rows[0]?.['version'] ?? 0);
  const applied: number[] = [];
  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;
    for (const statement of migration.statements) await executor.query(statement, []);
    await executor.query(`INSERT INTO schema_migrations (version, name) VALUES ($1, $2)`, [migration.version, migration.name]);
    applied.push(migration.version);
  }
  return applied;
}
