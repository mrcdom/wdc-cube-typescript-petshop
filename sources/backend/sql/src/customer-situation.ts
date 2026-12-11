/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A situação do tutor como expressão SQL (o critério `situation` e a ordem por ela em `CustomerCriteria`): a mesma
 * regra de `situationFrom` e `lastActivity` do núcleo.
 *
 * - `debtor`: saldo negativo;
 * - `active`: o mais recente entre o cadastro, o último atendimento não cancelado de um pet dele e a última venda paga
 *   a ele (os dois só até o dia de referência) tem no máximo `INACTIVE_AFTER_DAYS` dias;
 * - `inactive`: o resto.
 *
 * As duas subconsultas por tutor usam os índices `pets_customer`, `atendimentos_pet` e `vendas_customer`.
 */
import { INACTIVE_AFTER_DAYS } from 'petshop-backend-domain';
import { inline, sql, type Field } from 'wdc-framework-sql';
import type { PetshopTable } from './tables';

/** A situação (`'active' | 'inactive' | 'debtor'`) do tutor da linha `t` no dia (`AAAA-MM-DD`). */
export function situationExpr(t: PetshopTable, day: string): Field<string> {
  const id = t.cols['id']!;
  const next = sql`(${day}::date + 1)`;
  const lastVisit = sql`(SELECT max(v.start)::date FROM atendimentos v JOIN pets p ON p.id = v.pet_id
    WHERE p.customer_id = ${id} AND v.status <> 'cancelled' AND v.start < ${next})`;
  const lastSale = sql`(SELECT max(s.at)::date FROM vendas s WHERE s.customer_id = ${id} AND s.status = 'paid' AND s.at < ${next})`;
  return sql<string>`(CASE WHEN ${t.cols['balance']!} < 0 THEN 'debtor'
    WHEN GREATEST(${t.cols['created_at']!}::date, ${lastVisit}, ${lastSale}) >= ${day}::date - ${inline(String(INACTIVE_AFTER_DAYS))} THEN 'active'
    ELSE 'inactive' END)`;
}
