/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The cash registers in memory, with their movements (child table, in cascade; translatable note) and their sales.
 */
import {
  CashRegister,
  CashRegisterCriteria,
  CashRegisterOrderBy,
  CashRegisterRepository,
  columnOf,
  type CashMovement,
  type ChildRow,
} from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { diffChildren, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { SaleRepositoryImpl } from '../sale/sale_repository_impl';
import { childKey, type StoredRow } from '../tables';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { CashMovementMapping } from './cash_movement_mapping';

type CashRegisterRow = StoredRow<'cash_registers'>;
const changed = Repository.changed;

/** The movements as values (what `update` compares to decide whether to write them). */
const movementOf = (m: CashMovement | undefined) => (m ? [m.kind, m.amount, m.at, m.note] : undefined);
const movementsOf = (c: CashRegister) => c.movements?.map(movementOf);

export class CashRegisterRepositoryImpl extends MemoryRepositoryBase<CashRegister, CashRegisterCriteria, number> implements CashRegisterRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<CashRegister, CashRegisterRow> = new MemoryQueryBuilder<CashRegister, CashRegisterRow>()
    .setBeanFactory(() => new CashRegister())
    .setTable((ctx) => ctx.ambient.db.tables.cash_registers)
    .setOrdering((criteria) => CashRegisterRepositoryImpl.orderingOf(criteria))
    .setProjectionCheck((projection) => CashRegisterRepositoryImpl.checkProjection(projection))
    .addI64('id',         (r) => r.id)
    .addStr('date',       (r) => r.date)
    .addI32('opening',    (r) => r.opening)
    .addI32('closing',    (r) => r.closing)
    .addI32('difference', (r) => r.difference)
    .lazy((qb) => qb
      .addBeanField    ('unit',      UnitRepositoryImpl.QUERY,  { parent: (r) => r.unitId, child: (r) => r.id }, UnitRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r.unitId))
      .addBeanListField('movements', CashMovementMapping.QUERY, { parent: (r) => r.id, child: (r) => r['cashRegisterId'] })
      .addBeanListField('sales',     SaleRepositoryImpl.QUERY,  { parent: (r) => r.id, child: (r) => r.cashId }, SaleRepositoryImpl.QUERY.applyConditions))
    .lazy((qb) => CashRegisterRepositoryImpl.applyConditions(qb))
    .build();

  /** What a query that starts from the cash registers must not be asked for (see the SQL repository). */
  static checkProjection(projection: CashRegister): void {
    for (const sale of projection.sales ?? []) {
      if ((sale?.cashRegister?.sales?.length ?? 0) > 0)
        throw new InvalidRequestException("The sales of a cash register do not bring the register's sales again");
    }
  }

  /** The provisioned ordering (`CashRegisterOrderBy`), with the key as tie-breaker; none: by key. */
  static orderingOf(criteria: unknown): SortKey<CashRegisterRow>[] {
    if (!(criteria instanceof CashRegisterCriteria) || !criteria.orderBy) return [MemoryOrder.asc((r) => r.id)];
    if (criteria.orderBy === CashRegisterOrderBy.MOST_RECENT_FIRST) return [MemoryOrder.desc((r) => r.date), MemoryOrder.asc((r) => r.id)];
    throw new InvalidRequestException(`cash registers: unknown order: ${criteria.orderBy}`);
  }

  // :: Conditions (the criteria's fields over the row; a collection of cash registers filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<CashRegister, CashRegisterRow>): void {
    qb.addKeyCriterion('cashId', (r) => r.id)
      .addCriterion('unitId', (r) => r.unitId)
      .addCriterion('date', (r) => r.date)
      // open: no closing yet
      .addCriterion('open', (r) => r.closing == null);
  }

  // :: CashRegisterRepository

  newProjection(): CashRegister {
    return CashRegisterRepository.newProjection();
  }

  fetchById(id: number, projection?: CashRegister | null): Promise<CashRegister | null> {
    return CashRegisterRepository.fetchById(this, id, projection);
  }

  async count(criteria: CashRegisterCriteria): Promise<number> {
    return CashRegisterRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options() });
  }

  async fetch(criteria: CashRegisterCriteria, offset = 0, limit = 0): Promise<CashRegister[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return CashRegisterRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options() });
  }

  async insert(register: CashRegister): Promise<boolean> {
    const table = this.db.tables.cash_registers;
    register.id ??= table.nextId();
    table.insert({
      id: register.id,
      unitId: register.unit?.id as number,
      date: register.date ?? '',
      opening: register.opening ?? 0,
      closing: register.closing ?? null,
      difference: register.difference ?? null,
    });
    this.insertChildren(this.db.child('cash_movements'), 'cashRegisterId', register.id, register.movements, (m) => this.#movementRow(m, true));
    return true;
  }

  async update(newBean: CashRegister, oldBean?: CashRegister | null, projection?: CashRegister | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of CashRegister');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.cash_registers.has(id)) return false;
    const changes: Partial<CashRegisterRow> = {};
    if (changed(newBean, oldBean, projection, (c) => c.unit?.id)) changes.unitId = newBean.unit?.id as number;
    if (changed(newBean, oldBean, projection, (c) => c.date)) changes.date = newBean.date ?? '';
    if (changed(newBean, oldBean, projection, (c) => c.opening)) changes.opening = newBean.opening ?? 0;
    if (changed(newBean, oldBean, projection, (c) => c.closing)) changes.closing = newBean.closing ?? null;
    if (changed(newBean, oldBean, projection, (c) => c.difference)) changes.difference = newBean.difference ?? null;
    let updated = Object.keys(changes).length > 0 && this.db.tables.cash_registers.patch(id, changes);
    // the movements: diffed by position when projected and changed (the notes' other translations are kept)
    if (changed(newBean, oldBean, projection, movementsOf)) {
      this.#writeMovements(id, newBean.movements ?? [], oldBean?.movements);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: CashRegisterCriteria): Promise<number> {
    // cash registers go by any of their fields, but not by none: empty criteria would delete every register
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of CashRegister without any criterion');
    const ids = CashRegisterRepositoryImpl.QUERY.rows(criteria, null, this.options()).map((r) => r.id);
    // a register with sales stays: the sales point to it
    const keys = new Set<unknown>(ids);
    for (const sale of this.db.tables.sales.rows())
      if (sale.cashId != null && keys.has(sale.cashId)) throw new InvalidRequestException('delete of CashRegister with sales');
    this.deleteChildren(this.db.child('cash_movements'), 'cashRegisterId', ids);
    for (const id of ids) this.db.tables.cash_registers.delete(id);
    return ids.length;
  }

  /**
   * Writes the movements against the ones stored (`before`, by position: `diffChildren`): a new position is inserted
   * (the note also in the default column), a changed one patched (the note in the language's column only), the
   * positions beyond the list deleted. Without the stored list, the movements are rewritten.
   */
  #writeMovements(id: number, items: readonly CashMovement[], before: readonly CashMovement[] | undefined): void {
    const table = this.db.child('cash_movements');
    if (before == null) {
      this.replaceChildren(table, 'cashRegisterId', id, items, (m) => this.#movementRow(m, true));
      return;
    }
    diffChildren({
      table,
      oldRows: table.filter((r) => r['cashRegisterId'] === id).sort((a, b) => (a['pos'] as number) - (b['pos'] as number)),
      newItems: items,
      write: (item, i, stored) => {
        const key = { cashRegisterId: id, pos: i + 1 };
        const old = before[i];
        if (stored === undefined || old === undefined) return { ...this.#movementRow(item, true), ...key };
        if (JSON.stringify(movementOf(item)) === JSON.stringify(movementOf(old))) return { ...stored };
        const changes: ChildRow = { ...key, kind: item.kind ?? null, amount: item.amount ?? null, at: item.at ?? null };
        if (item.note !== old.note) changes[columnOf('note', this.locale)] = item.note ?? '';
        return changes;
      },
    });
  }

  /** A movement's row (`inserting`: the note also goes to the default column). */
  #movementRow(movement: CashMovement, inserting: boolean): ChildRow {
    const row: ChildRow = { kind: movement.kind ?? null, amount: movement.amount ?? null, at: movement.at ?? null };
    this.setTranslated(row, 'note', movement.note ?? '', inserting);
    return row;
  }
}
