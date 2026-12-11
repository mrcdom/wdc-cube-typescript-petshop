/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The changed passwords over SQL (key: the user's id; no row: the demo password applies).
 */
import { Password, PasswordCriteria, PasswordRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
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
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { EN_PASSWORD, type EnPassword } from './en_password';
import { UserRepositoryImpl } from './user_repository_impl';

const changed = Repository.changed;

export class PasswordRepositoryImpl extends SqlRepositoryBase<Password, PasswordCriteria, number> implements PasswordRepository {
  static readonly QUERY: JsonQuery<Password, EnPassword> = new JsonQueryBuilder<Password, EnPassword>()
    .setAlias('pw')
    .setBeanFactory(() => new Password())
    .setTableFactory((alias) => EN_PASSWORD.as(alias))
    .setOrdering((t, criteria) => PasswordRepositoryImpl.orderingOf(t, criteria))
    .addStr(
      'hash',
      (b) => b.hash,
      (b, v) => (b.hash = v),
      (t) => t.HASH,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'user',
        (b) => b.user,
        (b, v) => (b.user = v),
        UserRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().ID), UserRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.ID),
      );
    })
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnPassword, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnPassword>): Condition {
    return cq.criteria instanceof PasswordCriteria ? PasswordRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnPassword, criteria: PasswordCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: PasswordRepository

  newProjection(): Password {
    return PasswordRepository.newProjection();
  }

  fetchById(id: number, projection?: Password | null): Promise<Password | null> {
    return PasswordRepository.fetchById(this, id, projection);
  }

  count(criteria: PasswordCriteria): Promise<number> {
    return this.countWhere(EN_PASSWORD, (t) => PasswordRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: PasswordCriteria, offset = 0, limit = 0): Promise<Password[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = criteria?.projection ?? this.newProjection();
    const rows = await this.fetchBeans(PasswordRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => PasswordRepositoryImpl.conditions(x, criteria),
        (x) => PasswordRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(password: Password): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(password?.user?.id, 'insert of Password');
    const step = insertInto(EN_PASSWORD).set(EN_PASSWORD.ID, id);
    if (password.hash != null) step.set(EN_PASSWORD.HASH, password.hash);
    return (await this.execute(() => step)) > 0;
  }

  async update(newBean: Password, oldBean?: Password | null, projection?: Password | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.user?.id, 'update of Password');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!changed(newBean, oldBean, projection, (p) => p.hash)) return false;
    return (
      (await this.execute(() =>
        update(EN_PASSWORD)
          .set(EN_PASSWORD.HASH, newBean.hash ?? null)
          .where(EN_PASSWORD.ID.eq(id)),
      )) > 0
    );
  }

  async delete(criteria: PasswordCriteria): Promise<number> {
    if (criteria == null || !criteria.userId().isSet()) throw new InvalidRequestException('delete of Password without the key (userId)');
    return this.execute(() => deleteFrom(EN_PASSWORD).where(PasswordRepositoryImpl.conditions(EN_PASSWORD, criteria)));
  }
}

/** The passwords' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnPassword) {}

  apply(criteria: PasswordCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.userId()),
      CriterionTranslator.anyOf(criteria.anyOf() as PasswordCriteria[], (group) => this.apply(group)),
    ]);
  }
}
