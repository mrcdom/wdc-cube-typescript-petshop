/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * As tabelas em memória (uma `MemoryTable` por coleção, com as colunas de tradução, sob o
 * `MemoryTransactionService`) e as consultas de cada uma (`MemoryQueryBuilder`): o mapeamento dos critérios do
 * núcleo (`XxxCriteria`) para as colunas. Texto traduzível é comparado no idioma da consulta, por isso há um
 * conjunto de consultas por idioma (montado na 1ª vez).
 */
import {
  COLLECTION_NAMES,
  customerOrderTerms,
  customerSituationDay,
  dates,
  keyOf,
  situationFrom,
  type CustomerCriteria,
  type SituationCriterion,
  localizedValue,
  type CollectionName,
  type Collections,
  type Key,
  type Locale,
} from 'petshop-core';
import type { Criterion } from 'wdc-framework-domain';
import type { CustomerSituation } from 'petshop-api';
import { MemoryCriterionTranslator, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type MemoryTable, type MemoryTransactionService, type SortKey } from 'wdc-framework-memory';

/** As tabelas, por coleção. */
export type Tables = { [N in CollectionName]: MemoryTable<Collections[N], Key> };

/** Cria as tabelas (vazias) sob o serviço de transações. */
export function createTables(tx: MemoryTransactionService): Tables {
  const tables = {} as Record<CollectionName, MemoryTable<object, Key>>;
  for (const name of COLLECTION_NAMES) tables[name] = tx.table<object, Key>(name, (row) => keyOf(name, row as never));
  return tables as unknown as Tables;
}

/** As consultas, por coleção; o bean é a própria linha (a projeção é a entidade inteira, ver `repository.ts`). */
export type Queries = { [N in CollectionName]: MemoryQuery<Collections[N], Collections[N]> };

type Builder<N extends CollectionName> = MemoryQueryBuilder<Collections[N], Collections[N]>;
type Row<N extends CollectionName> = Readonly<Collections[N]>;

/** O critério casa se algum item da lista atende (`unitIds` contém a unidade). */
function anyItem<R, V>(list: (row: Readonly<R>) => readonly V[] | null | undefined) {
  return (criterion: Criterion<unknown, unknown>) => {
    const onItem = MemoryCriterionTranslator.translate((item: { value: V }) => item.value, criterion as Criterion<unknown, V>);
    return onItem && ((row: Readonly<R>) => (list(row) ?? []).some((value) => onItem({ value })));
  };
}

/** A última atividade guardada por conjunto de tabelas: refeita quando o dia ou a versão de alguma tabela muda. */
const activityCache = new WeakMap<Tables, { key: string; last: Map<number, number> }>();

/**
 * Dia (desde 1970) da última atividade de cada tutor até `day`: atendimento não cancelado de um pet dele ou venda
 * paga. A mesma conta de `lastActivity` do núcleo, sobre as linhas guardadas (os campos lidos não são traduzíveis).
 */
function lastActivityOf(tables: Tables, day: string): Map<number, number> {
  const key = `${day}|${tables.atendimentos.version}|${tables.vendas.version}|${tables.pets.version}`;
  const hit = activityCache.get(tables);
  if (hit?.key === key) return hit.last;
  const todayDay = dates.dayNumber(day);
  const owner = new Map<number, number>();
  for (const pet of tables.pets.rows()) owner.set(pet.id, pet.customerId);
  const last = new Map<number, number>();
  const touch = (customerId: number | undefined, at: string) => {
    const d = dates.dayNumber(at);
    if (customerId !== undefined && d <= todayDay && d > (last.get(customerId) ?? -Infinity)) last.set(customerId, d);
  };
  for (const v of tables.atendimentos.rows()) if (v.status !== 'cancelado') touch(owner.get(v.petId), v.start);
  for (const s of tables.vendas.rows()) if (s.status === 'paga' && s.customerId) touch(s.customerId, s.at);
  activityCache.set(tables, { key, last });
  return last;
}

/** A situação de cada tutor no dia (a de `situationFrom`). */
function situationIn(tables: Tables, day: string): (row: Row<'tutores'>) => CustomerSituation {
  const last = lastActivityOf(tables, day);
  const todayDay = dates.dayNumber(day);
  return (r) => situationFrom(r.balance, last.get(r.id), todayDay, dates.dayNumber(r.createdAt));
}

/** A ordem pedida aos tutores (`orderBy`), com o desempate pelo id; sem pedido, a da tabela. */
function customerOrdering(tables: Tables) {
  return (criteria: unknown): SortKey<Row<'tutores'>>[] | null => {
    const { orderBy, situationDay } = criteria as CustomerCriteria;
    if (!orderBy) return null;
    const keys = customerOrderTerms(orderBy).map(({ field, desc }) => {
      const get =
        field === 'situation'
          ? situationIn(tables, customerSituationDay(situationDay))
          : field === 'id'
            ? (r: Row<'tutores'>) => r.id
            : field === 'balance'
              ? (r: Row<'tutores'>) => r.balance
              : (r: Row<'tutores'>) => r.createdAt;
      return desc ? MemoryOrder.desc(get, 'last') : MemoryOrder.asc(get, 'last');
    });
    return [...keys, MemoryOrder.asc((r: Row<'tutores'>) => r.id)];
  };
}

/** O critério `situation` dos tutores: a situação no dia do critério. */
function situationCondition(tables: Tables) {
  return (criterion: Criterion<unknown, unknown>) => {
    const day = (criterion as SituationCriterion<unknown>).day();
    const onValue = MemoryCriterionTranslator.translate((item: { value: CustomerSituation }) => item.value, criterion as Criterion<unknown, CustomerSituation>);
    if (!onValue) return null;
    const situation = situationIn(tables, day);
    return (row: Row<'tutores'>) => onValue({ value: situation(row) });
  };
}

/** O mapeamento dos critérios de cada coleção; `t(campo)` lê o texto traduzível no idioma da consulta. */
function mappings(t: (field: string) => (row: object) => string, tables: Tables): { [N in CollectionName]: (b: Builder<N>) => Builder<N> } {
  return {
    unidades: (b) => b.addCriterion('unitId', (r: Row<'unidades'>) => r.id),
    usuarios: (b) =>
      b
        .addCriterion('userId', (r: Row<'usuarios'>) => r.id)
        .addCriterion('login', (r: Row<'usuarios'>) => r.login)
        .addCriterion('profile', (r: Row<'usuarios'>) => r.profile)
        .addCriterionCondition('unitId', anyItem((r: Row<'usuarios'>) => r.unitIds)),
    senhas: (b) => b.addCriterion('userId', (r: Row<'senhas'>) => r.id),
    especies: (b) => b.addCriterion('speciesId', (r: Row<'especies'>) => r.id).addCriterion('name', t('name')),
    racas: (b) =>
      b
        .addCriterion('breedId', (r: Row<'racas'>) => r.id)
        .addCriterion('speciesId', (r: Row<'racas'>) => r.speciesId)
        .addCriterion('group', t('group'))
        .addCriterion('name', t('name')),
    tutores: (b) =>
      b
        .addCriterion('customerId', (r: Row<'tutores'>) => r.id)
        .addCriterion('unitId', (r: Row<'tutores'>) => r.unitId)
        .addCriterion('cpf', (r: Row<'tutores'>) => r.cpf)
        .addCriterion('name', (r: Row<'tutores'>) => r.name)
        .addCriterion('email', (r: Row<'tutores'>) => r.email)
        .addCriterion('referredBy', (r: Row<'tutores'>) => r.referredBy)
        .addCriterion('createdAt', (r: Row<'tutores'>) => r.createdAt)
        .addCriterion('balance', (r: Row<'tutores'>) => r.balance)
        .addCriterion('marketing', (r: Row<'tutores'>) => r.marketing)
        .addCriterionCondition('situation', situationCondition(tables))
        .setOrdering(customerOrdering(tables)),
    pets: (b) =>
      b
        .addCriterion('petId', (r: Row<'pets'>) => r.id)
        .addCriterion('customerId', (r: Row<'pets'>) => r.customerId)
        .addCriterion('speciesId', (r: Row<'pets'>) => r.speciesId)
        .addCriterion('breedId', (r: Row<'pets'>) => r.breedId)
        .addCriterion('name', (r: Row<'pets'>) => r.name)
        .addCriterion('size', (r: Row<'pets'>) => r.size)
        .addCriterion('fatherId', (r: Row<'pets'>) => r.fatherId)
        .addCriterion('motherId', (r: Row<'pets'>) => r.motherId),
    vacinas: (b) =>
      b
        .addCriterion('vaccineId', (r: Row<'vacinas'>) => r.id)
        .addCriterion('petId', (r: Row<'vacinas'>) => r.petId)
        .addCriterion('date', (r: Row<'vacinas'>) => r.date)
        .addCriterion('next', (r: Row<'vacinas'>) => r.next),
    prontuario: (b) =>
      b
        .addCriterion('noteId', (r: Row<'prontuario'>) => r.id)
        .addCriterion('petId', (r: Row<'prontuario'>) => r.petId)
        .addCriterion('vetId', (r: Row<'prontuario'>) => r.vetId)
        .addCriterion('date', (r: Row<'prontuario'>) => r.date),
    servicos: (b) => b.addCriterion('serviceId', (r: Row<'servicos'>) => r.id).addCriterion('category', (r: Row<'servicos'>) => r.category),
    atendimentos: (b) =>
      b
        .addCriterion('visitId', (r: Row<'atendimentos'>) => r.id)
        .addCriterion('unitId', (r: Row<'atendimentos'>) => r.unitId)
        .addCriterion('petId', (r: Row<'atendimentos'>) => r.petId)
        .addCriterion('professionalId', (r: Row<'atendimentos'>) => r.professionalId)
        .addCriterion('status', (r: Row<'atendimentos'>) => r.status)
        .addCriterion('start', (r: Row<'atendimentos'>) => r.start),
    categorias: (b) => b.addCriterion('categoryId', (r: Row<'categorias'>) => r.id).addCriterion('parentId', (r: Row<'categorias'>) => r.parentId),
    fornecedores: (b) =>
      b
        .addCriterion('supplierId', (r: Row<'fornecedores'>) => r.id)
        .addCriterion('name', (r: Row<'fornecedores'>) => r.name)
        .addCriterion('cnpj', (r: Row<'fornecedores'>) => r.cnpj),
    produtos: (b) =>
      b
        .addCriterion('productId', (r: Row<'produtos'>) => r.id)
        .addCriterion('categoryId', (r: Row<'produtos'>) => r.categoryId)
        .addCriterion('supplierId', (r: Row<'produtos'>) => r.supplierId)
        .addCriterion('sku', (r: Row<'produtos'>) => r.sku)
        .addCriterion('ean', (r: Row<'produtos'>) => r.ean)
        .addCriterion('name', t('name'))
        .addCriterion('active', (r: Row<'produtos'>) => r.active),
    estoque: (b) =>
      b
        .addCriterion('productId', (r: Row<'estoque'>) => r.productId)
        .addCriterion('unitId', (r: Row<'estoque'>) => r.unitId)
        .addCriterion('quantity', (r: Row<'estoque'>) => r.quantity),
    movimentos: (b) =>
      b
        .addCriterion('movementId', (r: Row<'movimentos'>) => r.id)
        .addCriterion('productId', (r: Row<'movimentos'>) => r.productId)
        .addCriterion('unitId', (r: Row<'movimentos'>) => r.unitId)
        .addCriterion('kind', (r: Row<'movimentos'>) => r.kind)
        .addCriterion('at', (r: Row<'movimentos'>) => r.at),
    pedidos: (b) =>
      b
        .addCriterion('orderId', (r: Row<'pedidos'>) => r.id)
        .addCriterion('supplierId', (r: Row<'pedidos'>) => r.supplierId)
        .addCriterion('unitId', (r: Row<'pedidos'>) => r.unitId)
        .addCriterion('status', (r: Row<'pedidos'>) => r.status)
        .addCriterion('createdAt', (r: Row<'pedidos'>) => r.createdAt),
    vendas: (b) =>
      b
        .addCriterion('saleId', (r: Row<'vendas'>) => r.id)
        .addCriterion('unitId', (r: Row<'vendas'>) => r.unitId)
        .addCriterion('cashId', (r: Row<'vendas'>) => r.cashId)
        .addCriterion('sellerId', (r: Row<'vendas'>) => r.sellerId)
        .addCriterion('customerId', (r: Row<'vendas'>) => r.customerId)
        .addCriterion('status', (r: Row<'vendas'>) => r.status)
        .addCriterion('at', (r: Row<'vendas'>) => r.at),
    caixas: (b) =>
      b
        .addCriterion('cashId', (r: Row<'caixas'>) => r.id)
        .addCriterion('unitId', (r: Row<'caixas'>) => r.unitId)
        .addCriterion('date', (r: Row<'caixas'>) => r.date),
    campanhas: (b) =>
      b
        .addCriterion('campaignId', (r: Row<'campanhas'>) => r.id)
        .addCriterion('status', (r: Row<'campanhas'>) => r.status)
        .addCriterion('bannerId', (r: Row<'campanhas'>) => r.bannerId),
    arquivos: (b) => b.addCriterion('fileId', (r: Row<'arquivos'>) => r.id).addCriterion('userId', (r: Row<'arquivos'>) => r.userId),
  };
}

/** Monta as consultas das tabelas num idioma. Sem ordenação declarada: a ordem é a da tabela (a de inclusão). */
export function buildQueries(tables: Tables, locale: Locale): Queries {
  const t = (field: string) => (row: object) => localizedValue(row, field, locale) as string;
  const all = mappings(t, tables);
  const queries = {} as Record<CollectionName, unknown>;
  for (const name of COLLECTION_NAMES) {
    const map = all[name] as (b: Builder<typeof name>) => Builder<typeof name>;
    queries[name] = map(new MemoryQueryBuilder<Collections[typeof name], Collections[typeof name]>().setTable(tables[name])).build();
  }
  return queries as Queries;
}
