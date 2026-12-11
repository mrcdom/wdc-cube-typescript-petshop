/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The vaccines over SQL: translatable name.
 */
import { Vaccine, VaccineCriteria, VaccineOrderBy, VaccineRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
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
} from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import { EN_VACCINE, SQ_VACCINE, type EnVaccine } from './en_vaccine';

const changed = Repository.changed;
const { isoDate, translated } = SqlRepositoryBase;
const nameOf = (t: EnVaccine): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];

export class VaccineRepositoryImpl extends SqlRepositoryBase<Vaccine, VaccineCriteria, number> implements VaccineRepository {
  static readonly QUERY: JsonQuery<Vaccine, EnVaccine> = new JsonQueryBuilder<Vaccine, EnVaccine>()
    .setAlias('va')
    .setBeanFactory(() => new Vaccine())
    .setTableFactory((alias) => EN_VACCINE.as(alias))
    .setOrdering((t, criteria) => VaccineRepositoryImpl.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => translated(nameOf(t)),
    )
    .addStr(
      'date',
      (b) => b.date,
      (b, v) => (b.date = v),
      (t) => isoDate(t.DATE),
    )
    .addStr(
      'batch',
      (b) => b.batch,
      (b, v) => (b.batch = v),
      (t) => t.BATCH,
    )
    .addStr(
      'next',
      (b) => b.next,
      (b, v) => (b.next = v),
      (t) => isoDate(t.NEXT),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'pet',
        (b) => b.pet,
        (b, v) => (b.pet = v),
        PetRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().PET_ID), PetRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.PET_ID),
      );
    })
    .build();

  /** `MOST_RECENT_FIRST`: by date, most recent first; none: by key. Ties by key. */
  static orderingOf(t: EnVaccine, criteria: unknown): SortField[] {
    if (criteria instanceof VaccineCriteria && criteria.orderBy === VaccineOrderBy.MOST_RECENT_FIRST) return [t.DATE.desc(), t.ID.asc()];
    if (criteria instanceof VaccineCriteria && criteria.orderBy) throw new InvalidRequestException(`vaccines: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of vaccines: a pet's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnVaccine>): Condition {
    return cq.criteria instanceof VaccineCriteria ? VaccineRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnVaccine, criteria: VaccineCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: VaccineRepository

  newProjection(): Vaccine {
    return VaccineRepository.newProjection();
  }

  fetchById(id: number, projection?: Vaccine | null): Promise<Vaccine | null> {
    return VaccineRepository.fetchById(this, id, projection);
  }

  count(criteria: VaccineCriteria): Promise<number> {
    return this.countWhere(EN_VACCINE, (t) => VaccineRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: VaccineCriteria, offset = 0, limit = 0): Promise<Vaccine[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(VaccineRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => VaccineRepositoryImpl.conditions(x, criteria),
        (x) => VaccineRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(vaccine: Vaccine): Promise<boolean> {
    vaccine.id ??= await nextval(this.executor, SQ_VACCINE);
    const step = insertInto(EN_VACCINE).set(EN_VACCINE.ID, vaccine.id);
    if (vaccine.pet?.id != null) step.set(EN_VACCINE.PET_ID, vaccine.pet.id);
    this.setTranslated(step, nameOf(EN_VACCINE), vaccine.name, true);
    if (vaccine.date != null) step.set(EN_VACCINE.DATE, vaccine.date);
    if (vaccine.batch != null) step.set(EN_VACCINE.BATCH, vaccine.batch);
    step.set(EN_VACCINE.NEXT, vaccine.next ?? null);
    return (await this.execute(() => step)) > 0;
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
    return (await this.execute(() => step.where(EN_VACCINE.ID.eq(id)))) > 0;
  }

  async delete(criteria: VaccineCriteria): Promise<number> {
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Vaccine without any criterion');
    return this.execute(() => deleteFrom(EN_VACCINE).where(VaccineRepositoryImpl.conditions(EN_VACCINE, criteria)));
  }
}

/** The vaccines' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnVaccine) {}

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
