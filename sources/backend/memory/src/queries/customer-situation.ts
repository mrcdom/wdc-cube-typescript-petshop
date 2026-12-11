/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A situação dos tutores em memória: o critério `situation` e a ordem pedida (`orderBy`).
 */
import { customerOrderTerms, customerSituationDay, dates, situationFrom, type CustomerCriteria, type SituationCriterion } from 'petshop-backend-domain';
import type { CustomerSituation } from 'petshop-shared-api';
import type { Criterion } from 'wdc-framework-domain';
import { MemoryCriterionTranslator, MemoryOrder, type SortKey } from 'wdc-framework-memory';
import type { Tables } from '../tables';
import type { Row } from './query-mapping';

/** A última atividade guardada por conjunto de tabelas: refeita quando o dia ou a versão de alguma tabela muda. */
const activityCache = new WeakMap<Tables, { key: string; last: Map<number, number> }>();

/**
 * Dia (desde 1970) da última atividade de cada tutor até `day`: atendimento não cancelado de um pet dele ou venda
 * paga. A mesma conta de `lastActivity` do núcleo, sobre as linhas guardadas (os campos lidos não são traduzíveis).
 */
function lastActivityOf(tables: Tables, day: string): Map<number, number> {
  const key = `${day}|${tables.visits.version}|${tables.sales.version}|${tables.pets.version}`;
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
  for (const v of tables.visits.rows()) if (v.status !== 'cancelled') touch(owner.get(v.petId), v.start);
  for (const s of tables.sales.rows()) if (s.status === 'paid' && s.customerId) touch(s.customerId, s.at);
  activityCache.set(tables, { key, last });
  return last;
}

/** A situação de cada tutor no dia (a de `situationFrom`). */
function situationIn(tables: Tables, day: string): (row: Row<'customers'>) => CustomerSituation {
  const last = lastActivityOf(tables, day);
  const todayDay = dates.dayNumber(day);
  return (r) => situationFrom(r.balance, last.get(r.id), todayDay, dates.dayNumber(r.createdAt));
}

/** A ordem pedida aos tutores (`orderBy`), com o desempate pelo id; sem pedido, a da tabela. */
export function customerOrdering(tables: Tables) {
  return (criteria: unknown): SortKey<Row<'customers'>>[] | null => {
    const { orderBy, situationDay } = criteria as CustomerCriteria;
    if (!orderBy) return null;
    const keys = customerOrderTerms(orderBy).map(({ field, desc }) => {
      const get =
        field === 'situation'
          ? situationIn(tables, customerSituationDay(situationDay))
          : field === 'id'
            ? (r: Row<'customers'>) => r.id
            : field === 'balance'
              ? (r: Row<'customers'>) => r.balance
              : (r: Row<'customers'>) => r.createdAt;
      return desc ? MemoryOrder.desc(get, 'last') : MemoryOrder.asc(get, 'last');
    });
    return [...keys, MemoryOrder.asc((r: Row<'customers'>) => r.id)];
  };
}

/** O critério `situation` dos tutores: a situação no dia do critério. */
export function situationCondition(tables: Tables) {
  return (criterion: Criterion<unknown, unknown>) => {
    const day = (criterion as SituationCriterion<unknown>).day();
    const onValue = MemoryCriterionTranslator.translate((item: { value: CustomerSituation }) => item.value, criterion as Criterion<unknown, CustomerSituation>);
    if (!onValue) return null;
    const situation = situationIn(tables, day);
    return (row: Row<'customers'>) => onValue({ value: situation(row) });
  };
}
