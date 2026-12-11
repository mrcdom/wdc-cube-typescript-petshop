/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The species in memory: text key, insertion order, translatable name.
 */
import { Species, SpeciesCriteria, SpeciesRepository } from 'petshop-backend-domain';
import { InvalidRequestException, ProjectionValues, Repository } from 'wdc-framework-domain';
import { MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { BreedRepositoryImpl } from '../breed/breed_repository_impl';
import type { StoredRow } from '../tables';

type SpeciesRow = StoredRow<'species'>;
const PV = ProjectionValues.INSTANCE;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

export class SpeciesRepositoryImpl extends MemoryRepositoryBase<Species, SpeciesCriteria, string> implements SpeciesRepository {
  static readonly QUERY: MemoryQuery<Species, SpeciesRow> = new MemoryQueryBuilder<Species, SpeciesRow>()
    .setBeanFactory(() => new Species())
    .setTable(MemoryScope.source((db) => db.tables.species))
    .setOrdering((criteria) => SpeciesRepositoryImpl.orderingOf(criteria))
    .addStr(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => translated(r, 'name'),
    )
    .lazy((qb) => {
      qb.addBeanListField(
        'breeds',
        (b) => b.breeds,
        (b, v) => (b.breeds = v),
        BreedRepositoryImpl.QUERY,
        { parent: (r) => r.id, child: (r) => r.speciesId },
      );
    })
    .lazy((qb) => SpeciesRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: the insertion order (the table's). */
  static orderingOf(_criteria: unknown): SortKey<SpeciesRow>[] {
    return [];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<Species, SpeciesRow>): void {
    qb.addCriterion('speciesId', (r) => r.id).addCriterion('name', (r) => translated(r, 'name'));
  }

  // :: SpeciesRepository

  newProjection(): Species {
    return SpeciesRepository.newProjection();
  }

  fetchById(id: string, projection?: Species | null): Promise<Species | null> {
    return SpeciesRepository.fetchById(this, id, projection);
  }

  async count(criteria: SpeciesCriteria): Promise<number> {
    return this.inScope(() => SpeciesRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: SpeciesCriteria, offset = 0, limit = 0): Promise<Species[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection(), PV.str);
    return this.inScope(() => SpeciesRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  async insert(species: Species): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(species.id, 'insert of Species');
    const row: Record<string, unknown> = { id };
    this.setTranslated(row, 'name', species.name, true);
    this.db.tables.species.insert(row as unknown as SpeciesRow);
    return true;
  }

  async update(newBean: Species, oldBean?: Species | null, projection?: Species | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Species');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!changed(newBean, oldBean, projection, (s) => s.name)) return false;
    const changes: Record<string, unknown> = {};
    this.setTranslated(changes, 'name', newBean.name, false);
    return this.db.tables.species.patch(id, changes as Partial<SpeciesRow>);
  }

  async delete(criteria: SpeciesCriteria): Promise<number> {
    if (criteria == null || !criteria.speciesId().isSet()) throw new InvalidRequestException('delete of Species without the key (speciesId)');
    const rows = this.inScope(() => SpeciesRepositoryImpl.QUERY.rows(criteria));
    for (const row of rows) this.db.tables.species.delete(row.id);
    return rows.length;
  }
}
