/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The services of the schedule over SQL: translatable name, the price table as a JSON value.
 */
import { Service, ServiceCriteria, ServiceRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
import {
  CriterionTranslator,
  deleteFrom,
  exists,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  selectOne,
  update,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
  type QueryContext,
} from 'wdc-persistence-sql';
import { CORRELATED_JSON_DIALECT } from '../base/correlated_json_dialect';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { EN_VISIT_SERVICE } from '../visit/en_visit_service';
import { EN_SERVICE, SQ_SERVICE, type EnService } from './en_service';

const changed = Repository.changed;
const { translated } = SqlRepositoryBase;
const nameOf = (t: EnService): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];

export class ServiceRepositoryImpl extends SqlRepositoryBase<Service, ServiceCriteria, number> implements ServiceRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Service, EnService> = new JsonQueryBuilder<Service, EnService>()
    .setAlias('sv')
    .setBeanFactory(() => new Service())
    .setTableFactory((alias) => EN_SERVICE.as(alias))
    .setDialect(CORRELATED_JSON_DIALECT)
    .setOrdering((t, criteria, ctx) => ServiceRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',       (t) => t.ID)
    .addStr('category', (t) => t.CATEGORY)
    .addStr('name',     (t, ctx) => translated(nameOf(t), ctx))
    .addI32('minutes',  (t) => t.MINUTES)
    .addJson('prices',  (t) => t.PRICES)
    .addStr('color',    (t) => t.COLOR)
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnService, criteria: unknown, _ctx?: QueryContext): SortField[] {
    if (criteria instanceof ServiceCriteria && criteria.orderBy) throw new InvalidRequestException(`services: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of services: a visit's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnService>): Condition {
    return cq.criteria instanceof ServiceCriteria ? ServiceRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnService, criteria: ServiceCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: ServiceRepository

  newProjection(): Service {
    return ServiceRepository.newProjection();
  }

  fetchById(id: number, projection?: Service | null): Promise<Service | null> {
    return ServiceRepository.fetchById(this, id, projection);
  }

  count(criteria: ServiceCriteria): Promise<number> {
    return this.countWhere(ServiceRepositoryImpl.QUERY, (t, ctx) => ServiceRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: ServiceCriteria, offset = 0, limit = 0): Promise<Service[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      ServiceRepositoryImpl.QUERY,
      projection,
      (t, ctx) => ServiceRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => ServiceRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  async insert(service: Service): Promise<boolean> {
    service.id ??= await nextval(this.executor, SQ_SERVICE);
    const step = insertInto(EN_SERVICE).set(EN_SERVICE.ID, service.id);
    if (service.category != null) step.set(EN_SERVICE.CATEGORY, service.category);
    this.setTranslated(step, nameOf(EN_SERVICE), service.name ?? '', true);
    if (service.minutes != null) step.set(EN_SERVICE.MINUTES, service.minutes);
    if (service.prices != null) step.set(EN_SERVICE.PRICES, JSON.stringify(service.prices));
    if (service.color != null) step.set(EN_SERVICE.COLOR, service.color);
    return (await this.execute(step)) > 0;
  }

  async update(newBean: Service, oldBean?: Service | null, projection?: Service | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Service');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_SERVICE).set(EN_SERVICE.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (s) => s.category)) {
      step.set(EN_SERVICE.CATEGORY, newBean.category ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.name)) {
      this.setTranslated(step, nameOf(EN_SERVICE), newBean.name ?? '', false);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.minutes)) {
      step.set(EN_SERVICE.MINUTES, newBean.minutes ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.prices)) {
      step.set(EN_SERVICE.PRICES, newBean.prices == null ? null : JSON.stringify(newBean.prices));
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.color)) {
      step.set(EN_SERVICE.COLOR, newBean.color ?? null);
      hasChanges = true;
    }
    if (!hasChanges) return false;
    return (await this.execute(step.where(EN_SERVICE.ID.eq(id)))) > 0;
  }

  async delete(criteria: ServiceCriteria): Promise<number> {
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Service without any criterion');
    // a service some visit uses stays (the visit would lose its line)
    const vs = EN_VISIT_SERVICE.as('vs_of_service');
    const inUse = await this.countWhere(ServiceRepositoryImpl.QUERY, (t, ctx) =>
      CriterionTranslator.and([ServiceRepositoryImpl.conditions(t, criteria, ctx), exists(selectOne().from(vs).where(vs.SERVICE_ID.eq(t.ID)))]),
    );
    if (inUse > 0) throw new InvalidRequestException('delete of Service used by a visit');
    return this.execute(deleteFrom(EN_SERVICE).where(ServiceRepositoryImpl.conditions(EN_SERVICE, criteria, this.queryContext())));
  }
}

/** The services' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnService,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: ServiceCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.serviceId()),
      CriterionTranslator.translate(t.CATEGORY, criteria.category()),
      CriterionTranslator.anyOf(criteria.anyOf() as ServiceCriteria[], (group) => this.apply(group)),
    ]);
  }
}
