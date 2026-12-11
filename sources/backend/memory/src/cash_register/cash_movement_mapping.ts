/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a cash register's movements (child table `cash_movements`, owned by the register: no repository of
 * its own; read through the register's projection, written by `CashRegisterRepositoryImpl` in cascade). The note is
 * translatable.
 */
import { CASH_MOVEMENT_KINDS, CashMovement, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { CashRegisterRepositoryImpl } from './cash_register_repository_impl';

export class CashMovementMapping {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<CashMovement, ChildRow> = new MemoryQueryBuilder<CashMovement, ChildRow>()
    .setBeanFactory(() => new CashMovement())
    .setTable((ctx) => ctx.ambient.db.child('cash_movements'))
    .setOrdering(() => CashMovementMapping.orderingOf())
    .addI32('position', (r) => r['pos'] as number)
    .addEnm('kind',     CASH_MOVEMENT_KINDS, (r) => r['kind'] as NonNullable<CashMovement['kind']>)
    .addI32('amount',   (r) => r['amount'] as number)
    .addStr('at',       (r) => r['at'] as string)
    .addStr('note',     (r, ctx) => MemoryRepositoryBase.translated(r, 'note', ctx))
    .lazy((qb) => qb
      .addBeanField('cashRegister', CashRegisterRepositoryImpl.QUERY, { parent: (r) => r['cashRegisterId'], child: (r) => r.id }, CashRegisterRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['cashRegisterId'] as number)))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
