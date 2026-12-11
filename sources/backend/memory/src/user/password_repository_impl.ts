/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The changed passwords in memory (key: the user's id; no row: the demo password applies).
 */
import { Password, PasswordCriteria, PasswordRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import type { StoredRow } from '../tables';
import { UserRepositoryImpl } from './user_repository_impl';

type PasswordRow = StoredRow<'passwords'>;
const changed = Repository.changed;

export class PasswordRepositoryImpl extends MemoryRepositoryBase<Password, PasswordCriteria, number> implements PasswordRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<Password, PasswordRow> = new MemoryQueryBuilder<Password, PasswordRow>()
    .setBeanFactory(() => new Password())
    .setTable((ctx) => ctx.ambient.db.tables.passwords)
    .setOrdering(() => PasswordRepositoryImpl.orderingOf())
    .addStr('hash', (r) => r.hash)
    .lazy((qb) => qb
      .addBeanField('user', UserRepositoryImpl.QUERY, { parent: (r) => r.id, child: (r) => r.id }, UserRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r.id)))
    .lazy((qb) => PasswordRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(): SortKey<PasswordRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<Password, PasswordRow>): void {
    qb.addKeyCriterion('userId', (r) => r.id);
  }

  // :: PasswordRepository

  newProjection(): Password {
    return PasswordRepository.newProjection();
  }

  fetchById(id: number, projection?: Password | null): Promise<Password | null> {
    return PasswordRepository.fetchById(this, id, projection);
  }

  async count(criteria: PasswordCriteria): Promise<number> {
    return PasswordRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options() });
  }

  async fetch(criteria: PasswordCriteria, offset = 0, limit = 0): Promise<Password[]> {
    const projection = criteria?.projection ?? this.newProjection();
    return PasswordRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options() });
  }

  async insert(password: Password): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(password?.user?.id, 'insert of Password');
    this.db.tables.passwords.insert({ id, hash: password.hash ?? '' });
    return true;
  }

  async update(newBean: Password, oldBean?: Password | null, projection?: Password | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.user?.id, 'update of Password');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!changed(newBean, oldBean, projection, (p) => p.hash)) return false;
    return this.db.tables.passwords.patch(id, { hash: newBean.hash ?? '' });
  }

  async delete(criteria: PasswordCriteria): Promise<number> {
    if (criteria == null || !criteria.userId().isSet()) throw new InvalidRequestException('delete of Password without the key (userId)');
    const ids = PasswordRepositoryImpl.QUERY.rows(criteria, null, this.options()).map((r) => r.id);
    for (const id of ids) this.db.tables.passwords.delete(id);
    return ids.length;
  }
}
