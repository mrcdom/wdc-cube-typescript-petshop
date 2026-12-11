/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The cash registers over SQL, with their movements (child table, in cascade; translatable note) and their sales.
 */
import { CashRegister, CashRegisterCriteria, CashRegisterOrderBy, CashRegisterRepository, type CashMovement } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  sql,
  update,
  type Condition,
  type Insert,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { EN_SALE } from '../sale/en_sale';
import { SaleRepositoryImpl } from '../sale/sale_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { CashMovementMapping, noteOf } from './cash_movement_mapping';
import { EN_CASH_MOVEMENT, type EnCashMovement } from './en_cash_movement';
import { EN_CASH_REGISTER, SQ_CASH_REGISTER, type EnCashRegister } from './en_cash_register';

const changed = Repository.changed;
const { isoDate } = SqlRepositoryBase;

/** The movements as values (what `update` compares to decide whether to write them). */
const movementOf = (m: CashMovement | undefined) => (m ? [m.kind, m.amount, m.at, m.note] : undefined);
const movementsOf = (c: CashRegister) => c.movements?.map(movementOf);

export class CashRegisterRepositoryImpl extends SqlRepositoryBase<CashRegister, CashRegisterCriteria, number> implements CashRegisterRepository {
  static readonly QUERY: JsonQuery<CashRegister, EnCashRegister> = new JsonQueryBuilder<CashRegister, EnCashRegister>()
    .setAlias('cr')
    .setBeanFactory(() => new CashRegister())
    .setTableFactory((alias) => EN_CASH_REGISTER.as(alias))
    .setOrdering((t, criteria) => CashRegisterRepositoryImpl.orderingOf(t, criteria))
    .setProjectionCheck((projection) => CashRegisterRepositoryImpl.checkProjection(projection))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'date',
      (b) => b.date,
      (b, v) => (b.date = v),
      (t) => isoDate(t.DATE),
    )
    .addI32(
      'opening',
      (b) => b.opening,
      (b, v) => (b.opening = v),
      (t) => t.OPENING,
    )
    .addI32(
      'closing',
      (b) => b.closing,
      (b, v) => (b.closing = v),
      (t) => t.CLOSING,
    )
    .addI32(
      'difference',
      (b) => b.difference,
      (b, v) => (b.difference = v),
      (t) => t.DIFFERENCE,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'unit',
        (b) => b.unit,
        (b, v) => (b.unit = v),
        UnitRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().UNIT_ID), UnitRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.UNIT_ID),
      );
      qb.addBeanListField(
        'movements',
        (b) => b.movements,
        (b, v) => (b.movements = v),
        CashMovementMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().CASH_REGISTER_ID.eq(cq.getSuperTable().ID)),
      );
      qb.addBeanListField(
        'sales',
        (b) => b.sales,
        (b, v) => (b.sales = v),
        SaleRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().CASH_ID.eq(cq.getSuperTable().ID), SaleRepositoryImpl.applyConditions(cq)),
      );
    })
    .build();

  /**
   * What a query that starts from the cash registers must not be asked for: the sales of a register with the register's
   * sales again (a sale's cash register is the way back of the register's sales).
   */
  static checkProjection(projection: CashRegister): void {
    for (const sale of projection.sales ?? []) {
      if ((sale?.cashRegister?.sales?.length ?? 0) > 0)
        throw new InvalidRequestException("The sales of a cash register do not bring the register's sales again");
    }
  }

  /** The provisioned ordering (`CashRegisterOrderBy`), with the key as tie-breaker; none: by key. */
  static orderingOf(t: EnCashRegister, criteria: unknown): SortField[] {
    if (!(criteria instanceof CashRegisterCriteria) || !criteria.orderBy) return [t.ID.asc()];
    if (criteria.orderBy === CashRegisterOrderBy.MOST_RECENT_FIRST) return [t.DATE.desc(), t.ID.asc()];
    throw new InvalidRequestException(`cash registers: unknown order: ${criteria.orderBy}`);
  }

  // :: Conditions (also for the mappings that filter a collection of cash registers)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnCashRegister>): Condition {
    return cq.criteria instanceof CashRegisterCriteria ? CashRegisterRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnCashRegister, criteria: CashRegisterCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: CashRegisterRepository

  newProjection(): CashRegister {
    return CashRegisterRepository.newProjection();
  }

  fetchById(id: number, projection?: CashRegister | null): Promise<CashRegister | null> {
    return CashRegisterRepository.fetchById(this, id, projection);
  }

  count(criteria: CashRegisterCriteria): Promise<number> {
    return this.countWhere(EN_CASH_REGISTER, (t) => CashRegisterRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: CashRegisterCriteria, offset = 0, limit = 0): Promise<CashRegister[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(CashRegisterRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => CashRegisterRepositoryImpl.conditions(x, criteria),
        (x) => CashRegisterRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(register: CashRegister): Promise<boolean> {
    register.id ??= await nextval(this.executor, SQ_CASH_REGISTER);
    const step = insertInto(EN_CASH_REGISTER).set(EN_CASH_REGISTER.ID, register.id);
    if (register.unit?.id != null) step.set(EN_CASH_REGISTER.UNIT_ID, register.unit.id);
    if (register.date != null) step.set(EN_CASH_REGISTER.DATE, register.date);
    if (register.opening != null) step.set(EN_CASH_REGISTER.OPENING, register.opening);
    if (register.closing != null) step.set(EN_CASH_REGISTER.CLOSING, register.closing);
    if (register.difference != null) step.set(EN_CASH_REGISTER.DIFFERENCE, register.difference);
    const inserted = (await this.execute(() => step)) > 0;
    if (inserted) await this.insertChildren(EN_CASH_MOVEMENT, (t) => t.CASH_REGISTER_ID, register.id, register.movements, this.#setMovement(true));
    return inserted;
  }

  async update(newBean: CashRegister, oldBean?: CashRegister | null, projection?: CashRegister | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of CashRegister');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_CASH_REGISTER).set(EN_CASH_REGISTER.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (c) => c.unit?.id)) {
      step.set(EN_CASH_REGISTER.UNIT_ID, newBean.unit?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.date)) {
      step.set(EN_CASH_REGISTER.DATE, newBean.date ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.opening)) {
      step.set(EN_CASH_REGISTER.OPENING, newBean.opening ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.closing)) {
      step.set(EN_CASH_REGISTER.CLOSING, newBean.closing ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.difference)) {
      step.set(EN_CASH_REGISTER.DIFFERENCE, newBean.difference ?? null);
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(() => step.where(EN_CASH_REGISTER.ID.eq(id)))) > 0;
    // the movements: diffed by position when projected and changed (the notes' other translations are kept)
    if (changed(newBean, oldBean, projection, movementsOf)) {
      await this.#writeMovements(id, newBean.movements ?? [], oldBean?.movements);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: CashRegisterCriteria): Promise<number> {
    // cash registers go by any of their fields, but not by none: empty criteria would delete every register
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of CashRegister without any criterion');
    const keys = () => select(EN_CASH_REGISTER.ID).from(EN_CASH_REGISTER).where(CashRegisterRepositoryImpl.conditions(EN_CASH_REGISTER, criteria));
    // a register with sales stays: the sales point to it
    const withSales = await this.countWhere(EN_SALE, (s) => s.CASH_ID.in(keys()));
    if (withSales > 0) throw new InvalidRequestException('delete of CashRegister with sales');
    await this.deleteChildrenWhere(EN_CASH_MOVEMENT, (t) => t.CASH_REGISTER_ID, keys);
    return this.execute(() => deleteFrom(EN_CASH_REGISTER).where(CashRegisterRepositoryImpl.conditions(EN_CASH_REGISTER, criteria)));
  }

  /**
   * Writes the movements against the ones stored (`before`, by position): a new position is inserted (the note also in
   * the default column), a changed one updated (the note in the language's column only), the positions beyond the list
   * deleted. Without the stored list, the movements are rewritten.
   */
  async #writeMovements(id: number, items: readonly CashMovement[], before: readonly CashMovement[] | undefined): Promise<void> {
    const t = EN_CASH_MOVEMENT;
    if (before == null) {
      await this.replaceChildren(t, (x) => x.CASH_REGISTER_ID, id, items, this.#setMovement(true));
      return;
    }
    for (const [index, item] of items.entries()) {
      const old = before[index];
      const position = index + 1;
      if (!old) {
        const step = insertInto(t).set(t.CASH_REGISTER_ID, id).set(t.POS, position);
        this.#setMovement(true)(step, t, item);
        await this.execute(() => step);
        continue;
      }
      if (JSON.stringify(movementOf(item)) === JSON.stringify(movementOf(old))) continue;
      const step = update(t)
        .set(t.KIND, item.kind ?? null)
        .set(t.AMOUNT, item.amount ?? null)
        .set(t.AT, item.at ?? null);
      if (item.note !== old.note) this.setTranslated(step, noteOf(t), item.note ?? '', false);
      await this.execute(() => step.where(t.CASH_REGISTER_ID.eq(id).and(t.POS.eq(position))));
    }
    if (before.length > items.length) await this.execute(() => deleteFrom(t).where(t.CASH_REGISTER_ID.eq(id).and(t.POS.gt(items.length))));
  }

  /** A movement's columns (`inserting`: the note also goes to the default column). */
  #setMovement(inserting: boolean): (step: Insert, t: EnCashMovement, movement: CashMovement) => void {
    return (step, t, movement) => {
      step
        .set(t.KIND, movement.kind ?? null)
        .set(t.AMOUNT, movement.amount ?? null)
        .set(t.AT, movement.at ?? null);
      this.setTranslated(step, noteOf(t), movement.note ?? '', inserting);
    };
  }
}

/** The cash registers' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnCashRegister) {}

  apply(criteria: CashRegisterCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.cashId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.DATE, criteria.date()),
      // open: no closing yet
      CriterionTranslator.translate(sql<boolean>`(${t.CLOSING} IS NULL)`, criteria.open()),
      CriterionTranslator.anyOf(criteria.anyOf() as CashRegisterCriteria[], (group) => this.apply(group)),
    ]);
  }
}
