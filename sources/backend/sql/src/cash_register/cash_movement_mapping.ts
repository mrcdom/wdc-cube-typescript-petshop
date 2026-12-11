/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a cash register's movements (child table `cash_movements`, owned by the register: no repository of
 * its own; read through the register's projection, written by `CashRegisterRepositoryImpl` in cascade). The note is
 * translatable.
 */
import { CASH_MOVEMENT_KINDS, CashMovement } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { CashRegisterRepositoryImpl } from './cash_register_repository_impl';
import { EN_CASH_MOVEMENT, type EnCashMovement } from './en_cash_movement';

const { isoMinute, translated } = SqlRepositoryBase;
const kindOf = (text: string) => (text === 'withdrawal' || text === 'top_up' ? text : null);

/** The note's columns (translatable). */
export const noteOf = (t: EnCashMovement): TranslatedColumns => [t.NOTE, t.NOTE_PT, t.NOTE_IT];

export class CashMovementMapping {
  // prettier-ignore
  static readonly QUERY: JsonQuery<CashMovement, EnCashMovement> = new JsonQueryBuilder<CashMovement, EnCashMovement>()
    .setAlias('cm')
    .setBeanFactory(() => new CashMovement())
    .setTableFactory((alias) => EN_CASH_MOVEMENT.as(alias))
    .setOrdering((t) => CashMovementMapping.orderingOf(t))
    .addI32('position', (t) => t.POS)
    .addEnm('kind',     CASH_MOVEMENT_KINDS, (t) => t.KIND)
    .addI32('amount',   (t) => t.AMOUNT)
    .addStr('at',       (t) => isoMinute(t.AT))
    .addStr('note',     (t, ctx) => translated(noteOf(t), ctx))
    .lazy((qb) => qb
      .addBeanField('cashRegister', CashRegisterRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.CASH_REGISTER_ID), CashRegisterRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.CASH_REGISTER_ID)))
    .build();

  /** The list order. */
  static orderingOf(t: EnCashMovement): SortField[] {
    return [t.POS.asc()];
  }
}
