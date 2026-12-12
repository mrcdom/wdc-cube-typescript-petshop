/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The vaccines over SQL: translatable name.
 */
import { Vaccine, VaccineCriteria, VaccineOrderBy, VaccineRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  update,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
  type QueryContext,
} from 'wdc-persistence-sql';
import { CORRELATED_JSON_DIALECT } from '../base/correlated_json_dialect';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import { EN_VACCINE, SQ_VACCINE, type EnVaccine } from './en_vaccine';

const changed = Repository.changed;
const { isoDate, translated } = SqlRepositoryBase;
const nameOf = (t: EnVaccine): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];

export class VaccineRepositoryImpl extends SqlRepositoryBase<Vaccine, VaccineCriteria, number> implements VaccineRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Vaccine, EnVaccine> = new JsonQueryBuilder<Vaccine, EnVaccine>()
    .setAlias('va')
    .setBeanFactory(() => new Vaccine())
    .setTableFactory((alias) => EN_VACCINE.as(alias))
    .setDialect(CORRELATED_JSON_DIALECT)
    .setOrdering((t, criteria, ctx) => VaccineRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',    (t) => t.ID)
    .addStr('name',  (t, ctx) => translated(nameOf(t), ctx))
    .addStr('date',  (t) => isoDate(t.DATE))
    .addStr('batch', (t) => t.BATCH)
    .addStr('next',  (t) => isoDate(t.NEXT))
    .lazy((qb) => qb
      .addBeanField('pet', PetRepositoryImpl, (cq) => cq.child.ID.eq(cq.parent.PET_ID), (k) => k.addI64('id', (t) => t.PET_ID)))
    .build();

  /** `MOST_RECENT_FIRST`: by date, most recent first; none: by key. Ties by key. */
  static orderingOf(t: EnVaccine, criteria: unknown, _ctx?: QueryContext): SortField[] {
    if (criteria instanceof VaccineCriteria && criteria.orderBy === VaccineOrderBy.MOST_RECENT_FIRST) return [t.DATE.desc(), t.ID.asc()];
    if (criteria instanceof VaccineCriteria && criteria.orderBy) throw new InvalidRequestException(`vaccines: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of vaccines: a pet's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnVaccine>): Condition {
    return cq.criteria instanceof VaccineCriteria ? VaccineRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnVaccine, criteria: VaccineCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: VaccineRepository

  newProjection(): Vaccine {
    return VaccineRepository.newProjection();
  }

  fetchById(id: number, projection?: Vaccine | null): Promise<Vaccine | null> {
    return VaccineRepository.fetchById(this, id, projection);
  }

  count(criteria: VaccineCriteria): Promise<number> {
    return this.countWhere(VaccineRepositoryImpl.QUERY, (t, ctx) => VaccineRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: VaccineCriteria, offset = 0, limit = 0): Promise<Vaccine[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      VaccineRepositoryImpl.QUERY,
      projection,
      (t, ctx) => VaccineRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => VaccineRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  async insert(vaccine: Vaccine): Promise<boolean> {
    vaccine.id ??= await nextval(this.executor, SQ_VACCINE);
    const step = insertInto(EN_VACCINE).set(EN_VACCINE.ID, vaccine.id);
    if (vaccine.pet?.id != null) step.set(EN_VACCINE.PET_ID, vaccine.pet.id);
    this.setTranslated(step, nameOf(EN_VACCINE), vaccine.name, true);
    if (vaccine.date != null) step.set(EN_VACCINE.DATE, vaccine.date);
    if (vaccine.batch != null) step.set(EN_VACCINE.BATCH, vaccine.batch);
    step.set(EN_VACCINE.NEXT, vaccine.next ?? null);
    return (await this.execute(step)) > 0;
  }

  async update(newBean: Vaccine, oldBean?: Vaccine | null, projection?: Vaccine | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Vaccine');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_VACCINE).set(EN_VACCINE.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (v) => v.pet?.id)) {
      step.set(EN_VACCINE.PET_ID, newBean.pet?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (v) => v.name)) {
      this.setTranslated(step, nameOf(EN_VACCINE), newBean.name, false);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (v) => v.date)) {
      step.set(EN_VACCINE.DATE, newBean.date ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (v) => v.batch)) {
      step.set(EN_VACCINE.BATCH, newBean.batch ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (v) => v.next)) {
      step.set(EN_VACCINE.NEXT, newBean.next ?? null);
      hasChanges = true;
    }
    if (!hasChanges) return false;
    return (await this.execute(step.where(EN_VACCINE.ID.eq(id)))) > 0;
  }

  async delete(criteria: VaccineCriteria): Promise<number> {
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Vaccine without any criterion');
    return this.execute(deleteFrom(EN_VACCINE).where(VaccineRepositoryImpl.conditions(EN_VACCINE, criteria, this.queryContext())));
  }
}

/** The vaccines' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnVaccine,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: VaccineCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.vaccineId()),
      CriterionTranslator.translate(this.t.PET_ID, criteria.petId()),
      CriterionTranslator.translate(this.t.DATE, criteria.date()),
      CriterionTranslator.translate(this.t.NEXT, criteria.next()),
      CriterionTranslator.anyOf(criteria.anyOf() as VaccineCriteria[], (group) => this.apply(group)),
    ]);
  }
}
