/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The breeds over SQL: translatable group and name.
 */
import { Breed, BreedCriteria, BreedRepository } from 'petshop-backend-domain';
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
import { SpeciesRepositoryImpl } from '../species/species_repository_impl';
import { EN_BREED, SQ_BREED, type EnBreed } from './en_breed';

const changed = Repository.changed;
const { translated } = SqlRepositoryBase;
const groupOf = (t: EnBreed): TranslatedColumns => [t.GROUP, t.GROUP_PT, t.GROUP_IT];
const nameOf = (t: EnBreed): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];

export class BreedRepositoryImpl extends SqlRepositoryBase<Breed, BreedCriteria, number> implements BreedRepository {
  static readonly QUERY: JsonQuery<Breed, EnBreed> = new JsonQueryBuilder<Breed, EnBreed>()
    .setAlias('br')
    .setBeanFactory(() => new Breed())
    .setTableFactory((alias) => EN_BREED.as(alias))
    .setOrdering((t, criteria) => BreedRepositoryImpl.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'group',
      (b) => b.group,
      (b, v) => (b.group = v),
      (t) => translated(groupOf(t)),
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => translated(nameOf(t)),
    )
    .addStr(
      'size',
      (b) => b.size,
      (b, v) => (b.size = v),
      (t) => t.SIZE,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'species',
        (b) => b.species,
        (b, v) => (b.species = v),
        SpeciesRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().SPECIES_ID), SpeciesRepositoryImpl.applyConditions(cq)),
        (key) => key.addStr('id', (t) => t.SPECIES_ID),
      );
    })
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnBreed, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of breeds)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnBreed>): Condition {
    return cq.criteria instanceof BreedCriteria ? BreedRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnBreed, criteria: BreedCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: BreedRepository

  newProjection(): Breed {
    return BreedRepository.newProjection();
  }

  fetchById(id: number, projection?: Breed | null): Promise<Breed | null> {
    return BreedRepository.fetchById(this, id, projection);
  }

  count(criteria: BreedCriteria): Promise<number> {
    return this.countWhere(EN_BREED, (t) => BreedRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: BreedCriteria, offset = 0, limit = 0): Promise<Breed[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(BreedRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => BreedRepositoryImpl.conditions(x, criteria),
        (x) => BreedRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(breed: Breed): Promise<boolean> {
    breed.id ??= await nextval(this.executor, SQ_BREED);
    const step = insertInto(EN_BREED).set(EN_BREED.ID, breed.id);
    if (breed.species?.id != null) step.set(EN_BREED.SPECIES_ID, breed.species.id);
    this.setTranslated(step, groupOf(EN_BREED), breed.group, true);
    this.setTranslated(step, nameOf(EN_BREED), breed.name, true);
    if (breed.size != null) step.set(EN_BREED.SIZE, breed.size);
    return (await this.execute(() => step)) > 0;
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
    if (changed(newBean, oldBean, projection, (b) => b.name)) {
      this.setTranslated(step, nameOf(EN_BREED), newBean.name, false);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (b) => b.size)) {
      step.set(EN_BREED.SIZE, newBean.size ?? null);
      hasChanges = true;
    }
    if (!hasChanges) return false;
    return (await this.execute(() => step.where(EN_BREED.ID.eq(id)))) > 0;
  }

  async delete(criteria: BreedCriteria): Promise<number> {
    if (criteria == null || !criteria.breedId().isSet()) throw new InvalidRequestException('delete of Breed without the key (breedId)');
    return this.execute(() => deleteFrom(EN_BREED).where(BreedRepositoryImpl.conditions(EN_BREED, criteria)));
  }
}

/** The breeds' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnBreed) {}

  apply(criteria: BreedCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.breedId()),
      CriterionTranslator.translate(this.t.SPECIES_ID, criteria.speciesId()),
      CriterionTranslator.translate(translated(groupOf(this.t)), criteria.group()),
      CriterionTranslator.translate(translated(nameOf(this.t)), criteria.name()),
      CriterionTranslator.anyOf(criteria.anyOf() as BreedCriteria[], (group) => this.apply(group)),
    ]);
  }
}
