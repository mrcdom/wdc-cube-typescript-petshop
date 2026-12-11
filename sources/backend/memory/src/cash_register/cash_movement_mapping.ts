/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a cash register's movements (child table `cash_movements`, owned by the register: no repository of
 * its own; read through the register's projection, written by `CashRegisterRepositoryImpl` in cascade). The note is
 * translatable.
 */
import { CashMovement, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { CashRegisterRepositoryImpl } from './cash_register_repository_impl';

export class CashMovementMapping {
  static readonly QUERY: MemoryQuery<CashMovement, ChildRow> = new MemoryQueryBuilder<CashMovement, ChildRow>()
    .setBeanFactory(() => new CashMovement())
    .setTable(MemoryScope.source((db) => db.child('cash_movements')))
    .setOrdering(() => CashMovementMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .addEnm(
      'kind',
      (b) => b.kind,
      (b, v) => (b.kind = v),
      (r) => r['kind'] as NonNullable<CashMovement['kind']>,
      'withdrawal',
    )
    .addI32(
      'amount',
      (b) => b.amount,
      (b, v) => (b.amount = v),
      (r) => r['amount'] as number,
    )
    .addStr(
      'at',
      (b) => b.at,
      (b, v) => (b.at = v),
      (r) => r['at'] as string,
    )
    .addStr(
      'note',
      (b) => b.note,
      (b, v) => (b.note = v),
      (r) => MemoryRepositoryBase.translated(r, 'note'),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'cashRegister',
        (b) => b.cashRegister,
        (b, v) => (b.cashRegister = v),
        CashRegisterRepositoryImpl.QUERY,
        { parent: (r) => r['cashRegisterId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['cashRegisterId'] as number),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
