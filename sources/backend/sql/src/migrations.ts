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
import type { SqlExecutor } from 'wdc-framework-sql';
import { DEMO } from './schema/demo';
import { SCHEMA } from './schema/schema';

/** Uma migração: versão, nome e comandos. */
export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly statements: readonly string[];
}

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
