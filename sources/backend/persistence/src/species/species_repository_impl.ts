/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The species over SQL: text key, insertion order (`pos`), translatable name.
 */
import { Species, SpeciesCriteria, SpeciesRepository } from 'petshop-backend-domain';
import { InvalidRequestException, ProjectionValues, Repository } from 'wdc-persistence-domain';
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
  type QueryContext,
} from 'wdc-persistence-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import type { TranslatedColumns } from '../base/translated_columns';
import { BreedRepositoryImpl } from '../breed/breed_repository_impl';
import { EN_SPECIES, type EnSpecies } from './en_species';

const PV = ProjectionValues.INSTANCE;
const changed = Repository.changed;
const { translated } = SqlRepositoryBase;
const nameOf = (t: EnSpecies): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];

export class SpeciesRepositoryImpl extends SqlRepositoryBase<Species, SpeciesCriteria, string> implements SpeciesRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Species, EnSpecies> = new JsonQueryBuilder<Species, EnSpecies>()
    .setAlias('sp')
    .setBeanFactory(() => new Species())
    .setTableFactory((alias) => EN_SPECIES.as(alias))
    .setOrdering((t, criteria, ctx) => SpeciesRepositoryImpl.orderingOf(t, criteria, ctx))
    .addStr('id',   (t) => t.ID)
    .addStr('name', (t, ctx) => translated(nameOf(t), ctx))
    .lazy((qb) => qb
      .addBeanListField('breeds', BreedRepositoryImpl, (cq) => cq.child.SPECIES_ID.eq(cq.parent.ID)))
    .build();

  /** No ordering provisioned: the insertion order (`pos`). */
  static orderingOf(t: EnSpecies, _criteria: unknown, _ctx?: QueryContext): SortField[] {
    return [t.POS.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of species)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnSpecies>): Condition {
    return cq.criteria instanceof SpeciesCriteria ? SpeciesRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnSpecies, criteria: SpeciesCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: SpeciesRepository

  newProjection(): Species {
    return SpeciesRepository.newProjection();
  }

  fetchById(id: string, projection?: Species | null): Promise<Species | null> {
    return SpeciesRepository.fetchById(this, id, projection);
  }

  count(criteria: SpeciesCriteria): Promise<number> {
    return this.countWhere(SpeciesRepositoryImpl.QUERY, (t, ctx) => SpeciesRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: SpeciesCriteria, offset = 0, limit = 0): Promise<Species[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection(), PV.str);
    return this.fetchWhere(
      SpeciesRepositoryImpl.QUERY,
      projection,
      (t, ctx) => SpeciesRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => SpeciesRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  async insert(species: Species): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(species.id, 'insert of Species');
    const step = insertInto(EN_SPECIES).set(EN_SPECIES.ID, id);
    this.setTranslated(step, nameOf(EN_SPECIES), species.name, true);
    return (await this.execute(step)) > 0;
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
    const updated = (await this.execute(step.where(EN_SPECIES.ID.eq(id)))) > 0;
    // the species' pets hold its name
    if (updated) await this.changed('species', [id]);
    return updated;
  }

  async delete(criteria: SpeciesCriteria): Promise<number> {
    if (criteria == null || !criteria.speciesId().isSet()) throw new InvalidRequestException('delete of Species without the key (speciesId)');
    return this.execute(deleteFrom(EN_SPECIES).where(SpeciesRepositoryImpl.conditions(EN_SPECIES, criteria, this.queryContext())));
  }
}

/** The species' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnSpecies,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: SpeciesCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.speciesId()),
      CriterionTranslator.translate(translated(nameOf(this.t), this.ctx), criteria.name()),
      CriterionTranslator.anyOf(criteria.anyOf() as SpeciesCriteria[], (group) => this.apply(group)),
    ]);
  }
}
