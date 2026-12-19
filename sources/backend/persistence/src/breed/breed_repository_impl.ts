/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The breeds over SQL: translatable group and name.
 */
import { Breed, BreedCriteria, BreedRepository } from 'petshop-backend-domain';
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
import { SqlRepositoryBase } from '../base/sql_repository_base';
import type { TranslatedColumns } from '../base/translated_columns';
import { SpeciesRepositoryImpl } from '../species/species_repository_impl';
import { EN_BREED, SQ_BREED, type EnBreed } from './en_breed';

const changed = Repository.changed;
const { translated } = SqlRepositoryBase;
const groupOf = (t: EnBreed): TranslatedColumns => [t.GROUP, t.GROUP_PT, t.GROUP_IT];
const nameOf = (t: EnBreed): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];

export class BreedRepositoryImpl extends SqlRepositoryBase<Breed, BreedCriteria, number> implements BreedRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Breed, EnBreed> = new JsonQueryBuilder<Breed, EnBreed>()
    .setAlias('br')
    .setBeanFactory(() => new Breed())
    .setTableFactory((alias) => EN_BREED.as(alias))
    .setOrdering((t, criteria, ctx) => BreedRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',    (t) => t.ID)
    .addStr('group', (t, ctx) => translated(groupOf(t), ctx))
    .addStr('name',  (t, ctx) => translated(nameOf(t), ctx))
    .addStr('size',  (t) => t.SIZE)
    .lazy((qb) => qb
      .addBeanField('species', SpeciesRepositoryImpl, (cq) => cq.child.ID.eq(cq.parent.SPECIES_ID), (k) => k.addStr('id', (t) => t.SPECIES_ID)))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnBreed, _criteria: unknown, _ctx?: QueryContext): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of breeds)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnBreed>): Condition {
    return cq.criteria instanceof BreedCriteria ? BreedRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnBreed, criteria: BreedCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: BreedRepository

  newProjection(): Breed {
    return BreedRepository.newProjection();
  }

  fetchById(id: number, projection?: Breed | null): Promise<Breed | null> {
    return BreedRepository.fetchById(this, id, projection);
  }

  count(criteria: BreedCriteria): Promise<number> {
    return this.countWhere(BreedRepositoryImpl.QUERY, (t, ctx) => BreedRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: BreedCriteria, offset = 0, limit = 0): Promise<Breed[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      BreedRepositoryImpl.QUERY,
      projection,
      (t, ctx) => BreedRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => BreedRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  async insert(breed: Breed): Promise<boolean> {
    breed.id ??= await nextval(this.executor, SQ_BREED);
    const step = insertInto(EN_BREED).set(EN_BREED.ID, breed.id);
    if (breed.species?.id != null) step.set(EN_BREED.SPECIES_ID, breed.species.id);
    this.setTranslated(step, groupOf(EN_BREED), breed.group, true);
    this.setTranslated(step, nameOf(EN_BREED), breed.name, true);
    if (breed.size != null) step.set(EN_BREED.SIZE, breed.size);
    return (await this.execute(step)) > 0;
  }

  async update(newBean: Breed, oldBean?: Breed | null, projection?: Breed | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Breed');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_BREED).set(EN_BREED.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (b) => b.species?.id)) {
      step.set(EN_BREED.SPECIES_ID, newBean.species?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (b) => b.group)) {
      this.setTranslated(step, groupOf(EN_BREED), newBean.group, false);
      hasChanges = true;
    }
    const renamed = changed(newBean, oldBean, projection, (b) => b.name);
    if (renamed) {
      this.setTranslated(step, nameOf(EN_BREED), newBean.name, false);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (b) => b.size)) {
      step.set(EN_BREED.SIZE, newBean.size ?? null);
      hasChanges = true;
    }
    if (!hasChanges) return false;
    const updated = (await this.execute(step.where(EN_BREED.ID.eq(id)))) > 0;
    // the breed's pets hold its name
    if (updated && renamed) await this.changed('breeds', [id]);
    return updated;
  }

  async delete(criteria: BreedCriteria): Promise<number> {
    if (criteria == null || !criteria.breedId().isSet()) throw new InvalidRequestException('delete of Breed without the key (breedId)');
    return this.execute(deleteFrom(EN_BREED).where(BreedRepositoryImpl.conditions(EN_BREED, criteria, this.queryContext())));
  }
}

/** The breeds' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnBreed,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: BreedCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.breedId()),
      CriterionTranslator.translate(this.t.SPECIES_ID, criteria.speciesId()),
      CriterionTranslator.translate(translated(groupOf(this.t), this.ctx), criteria.group()),
      CriterionTranslator.translate(translated(nameOf(this.t), this.ctx), criteria.name()),
      CriterionTranslator.anyOf(criteria.anyOf() as BreedCriteria[], (group) => this.apply(group)),
    ]);
  }
}
