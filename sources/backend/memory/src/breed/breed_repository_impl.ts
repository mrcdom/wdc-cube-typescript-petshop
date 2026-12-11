/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The breeds in memory: translatable group and name.
 */
import { Breed, BreedCriteria, BreedRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { SpeciesRepositoryImpl } from '../species/species_repository_impl';
import type { StoredRow } from '../tables';

type BreedRow = StoredRow<'breeds'> & { size?: string };
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

export class BreedRepositoryImpl extends MemoryRepositoryBase<Breed, BreedCriteria, number> implements BreedRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<Breed, BreedRow> = new MemoryQueryBuilder<Breed, BreedRow>()
    .setBeanFactory(() => new Breed())
    .setTable((ctx) => ctx.ambient.db.tables.breeds as never)
    .setOrdering((criteria) => BreedRepositoryImpl.orderingOf(criteria))
    .addI64('id',    (r) => r.id)
    .addStr('group', (r, ctx) => translated(r, 'group', ctx))
    .addStr('name',  (r, ctx) => translated(r, 'name', ctx))
    .addStr('size',  (r) => r.size)
    .lazy((qb) => qb
      .addBeanField('species', SpeciesRepositoryImpl.QUERY, { parent: (r) => r.speciesId, child: (r) => r.id }, SpeciesRepositoryImpl.QUERY.applyConditions, (k) => k.addStr('id', (r) => r.speciesId)))
    .lazy((qb) => BreedRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(_criteria: unknown): SortKey<BreedRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<Breed, BreedRow>): void {
    qb.addKeyCriterion('breedId', (r) => r.id)
      .addCriterion('speciesId', (r) => r.speciesId)
      .addCriterion('group', (r, ctx) => translated(r, 'group', ctx))
      .addCriterion('name', (r, ctx) => translated(r, 'name', ctx));
  }

  // :: BreedRepository

  newProjection(): Breed {
    return BreedRepository.newProjection();
  }

  fetchById(id: number, projection?: Breed | null): Promise<Breed | null> {
    return BreedRepository.fetchById(this, id, projection);
  }

  async count(criteria: BreedCriteria): Promise<number> {
    return BreedRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options() });
  }

  async fetch(criteria: BreedCriteria, offset = 0, limit = 0): Promise<Breed[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return BreedRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options() });
  }

  async insert(breed: Breed): Promise<boolean> {
    const table = this.db.tables.breeds;
    breed.id ??= table.nextId();
    const row: Record<string, unknown> = { id: breed.id, speciesId: breed.species?.id ?? null };
    this.setTranslated(row, 'group', breed.group, true);
    this.setTranslated(row, 'name', breed.name, true);
    if (breed.size != null) row['size'] = breed.size;
    table.insert(row as unknown as StoredRow<'breeds'>);
    return true;
  }

  async update(newBean: Breed, oldBean?: Breed | null, projection?: Breed | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Breed');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (b) => b.species?.id)) changes['speciesId'] = newBean.species?.id ?? null;
    if (changed(newBean, oldBean, projection, (b) => b.group)) this.setTranslated(changes, 'group', newBean.group, false);
    if (changed(newBean, oldBean, projection, (b) => b.name)) this.setTranslated(changes, 'name', newBean.name, false);
    if (changed(newBean, oldBean, projection, (b) => b.size)) changes['size'] = newBean.size ?? null;
    if (Object.keys(changes).length === 0) return false;
    return this.db.tables.breeds.patch(id, changes as Partial<StoredRow<'breeds'>>);
  }

  async delete(criteria: BreedCriteria): Promise<number> {
    if (criteria == null || !criteria.breedId().isSet()) throw new InvalidRequestException('delete of Breed without the key (breedId)');
    const rows = BreedRepositoryImpl.QUERY.rows(criteria, null, this.options());
    for (const row of rows) this.db.tables.breeds.delete(row.id);
    return rows.length;
  }
}
