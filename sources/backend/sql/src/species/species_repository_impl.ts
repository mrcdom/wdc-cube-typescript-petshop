/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The species over SQL: text key, insertion order (`pos`), translatable name.
 */
import { Species, SpeciesCriteria, SpeciesRepository } from 'petshop-backend-domain';
import { InvalidRequestException, ProjectionValues, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  noCondition,
  update,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { BreedRepositoryImpl } from '../breed/breed_repository_impl';
import { EN_SPECIES, type EnSpecies } from './en_species';

const PV = ProjectionValues.INSTANCE;
const changed = Repository.changed;
const { translated } = SqlRepositoryBase;
const nameOf = (t: EnSpecies): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];

export class SpeciesRepositoryImpl extends SqlRepositoryBase<Species, SpeciesCriteria, string> implements SpeciesRepository {
  static readonly QUERY: JsonQuery<Species, EnSpecies> = new JsonQueryBuilder<Species, EnSpecies>()
    .setAlias('sp')
    .setBeanFactory(() => new Species())
    .setTableFactory((alias) => EN_SPECIES.as(alias))
    .setOrdering((t, criteria) => SpeciesRepositoryImpl.orderingOf(t, criteria))
    .addStr(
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
    .lazy((qb) => {
      qb.addBeanListField(
        'breeds',
        (b) => b.breeds,
        (b, v) => (b.breeds = v),
        BreedRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().SPECIES_ID.eq(cq.getSuperTable().ID), BreedRepositoryImpl.applyConditions(cq)),
      );
    })
    .build();

  /** No ordering provisioned: the insertion order (`pos`). */
  static orderingOf(t: EnSpecies, _criteria: unknown): SortField[] {
    return [t.POS.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of species)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnSpecies>): Condition {
    return cq.criteria instanceof SpeciesCriteria ? SpeciesRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnSpecies, criteria: SpeciesCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: SpeciesRepository

  newProjection(): Species {
    return SpeciesRepository.newProjection();
  }

  fetchById(id: string, projection?: Species | null): Promise<Species | null> {
    return SpeciesRepository.fetchById(this, id, projection);
  }

  count(criteria: SpeciesCriteria): Promise<number> {
    return this.countWhere(EN_SPECIES, (t) => SpeciesRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: SpeciesCriteria, offset = 0, limit = 0): Promise<Species[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection(), PV.str);
    const rows = await this.fetchBeans(SpeciesRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => SpeciesRepositoryImpl.conditions(x, criteria),
        (x) => SpeciesRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(species: Species): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(species.id, 'insert of Species');
    const step = insertInto(EN_SPECIES).set(EN_SPECIES.ID, id);
    this.setTranslated(step, nameOf(EN_SPECIES), species.name, true);
    return (await this.execute(() => step)) > 0;
  }

  async update(newBean: Species, oldBean?: Species | null, projection?: Species | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Species');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!changed(newBean, oldBean, projection, (s) => s.name)) return false;
    const step = update(EN_SPECIES);
    this.setTranslated(step, nameOf(EN_SPECIES), newBean.name, false);
    return (await this.execute(() => step.where(EN_SPECIES.ID.eq(id)))) > 0;
  }

  async delete(criteria: SpeciesCriteria): Promise<number> {
    if (criteria == null || !criteria.speciesId().isSet()) throw new InvalidRequestException('delete of Species without the key (speciesId)');
    return this.execute(() => deleteFrom(EN_SPECIES).where(SpeciesRepositoryImpl.conditions(EN_SPECIES, criteria)));
  }
}

/** The species' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnSpecies) {}

  apply(criteria: SpeciesCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.speciesId()),
      CriterionTranslator.translate(translated(nameOf(this.t)), criteria.name()),
      CriterionTranslator.anyOf(criteria.anyOf() as SpeciesCriteria[], (group) => this.apply(group)),
    ]);
  }
}
