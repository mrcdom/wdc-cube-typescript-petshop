/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The visits of the schedule over SQL, with their services and their timeline (child tables, in cascade);
 * translatable notes (the visit's and each event's).
 */
import {
  VISIT_STATUS_VALUES,
  Visit,
  VisitCriteria,
  VisitOrderBy,
  VisitRepository,
  type VisitDayCounts,
  type VisitedBreed,
  type VisitEvent,
  type VisitService,
  type VisitServiceLines,
} from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
import {
  count,
  CriterionTranslator,
  deleteFrom,
  diffChildren,
  inline,
  insertInto,
  JsonQueryBuilder,
  Measure,
  nextval,
  noCondition,
  select,
  sql,
  update,
  type ColumnSetter,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type QueryContext,
  type Select,
  type SortField,
} from 'wdc-persistence-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { EN_PET } from '../pet/en_pet';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { EN_VISIT, SQ_VISIT, type EnVisit } from './en_visit';
import { EN_VISIT_EVENT, type EnVisitEvent } from './en_visit_event';
import { EN_VISIT_SERVICE, type EnVisitService } from './en_visit_service';
import { eventNoteOf, VisitEventMapping } from './visit_event_mapping';
import { VisitServiceMapping } from './visit_service_mapping';

const changed = Repository.changed;
const { isoDate, isoMinute, translated } = SqlRepositoryBase;

/** `serviceLines`' first line as one number: visit key × `LINE_SPAN` + position (a visit has fewer lines). */
const LINE_SPAN = 1_000_000;
const notesOf = (t: EnVisit): TranslatedColumns => [t.NOTES, t.NOTES_PT, t.NOTES_IT];

/** The owned lists as values (what `update` compares to decide whether to write them). */
const servicesOf = (v: Visit) => v.services?.map((s) => s.service?.id);
const eventsOf = (v: Visit) => v.events?.map(eventValue);
const eventValue = (e: VisitEvent) => [e.at, e.status, e.user?.id, e.note];

export class VisitRepositoryImpl extends SqlRepositoryBase<Visit, VisitCriteria, number> implements VisitRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Visit, EnVisit> = new JsonQueryBuilder<Visit, EnVisit>()
    .setAlias('v')
    .setBeanFactory(() => new Visit())
    .setTableFactory((alias) => EN_VISIT.as(alias))
    .setOrdering((t, criteria, ctx) => VisitRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',     (t) => t.ID)
    .addStr('start',  (t) => isoMinute(t.START))
    .addStr('end',    (t) => isoMinute(t.END))
    .addEnm('status', VISIT_STATUS_VALUES, (t) => t.STATUS)
    .addStr('notes',  (t, ctx) => translated(notesOf(t), ctx))
    .lazy((qb) => qb
      .addBeanField    ('unit',         UnitRepositoryImpl,  (cq) => cq.child.ID.eq(cq.parent.UNIT_ID),         (k) => k.addI64('id', (t) => t.UNIT_ID))
      .addBeanField    ('pet',          PetRepositoryImpl,   (cq) => cq.child.ID.eq(cq.parent.PET_ID),          (k) => k.addI64('id', (t) => t.PET_ID))
      .addBeanField    ('professional', UserRepositoryImpl,  (cq) => cq.child.ID.eq(cq.parent.PROFESSIONAL_ID), (k) => k.addI64('id', (t) => t.PROFESSIONAL_ID))
      .addBeanListField('services',     VisitServiceMapping, (cq) => cq.child.VISIT_ID.eq(cq.parent.ID))
      .addBeanListField('events',       VisitEventMapping,   (cq) => cq.child.VISIT_ID.eq(cq.parent.ID)))
    .build();

  /** By key; `BY_START`: by start, then by professional. */
  static orderingOf(t: EnVisit, criteria: unknown, _ctx?: QueryContext): SortField[] {
    if (!(criteria instanceof VisitCriteria) || !criteria.orderBy) return [t.ID.asc()];
    if (criteria.orderBy === VisitOrderBy.BY_START) return [t.START.asc(), t.PROFESSIONAL_ID.asc(), t.ID.asc()];
    throw new InvalidRequestException(`visits: unknown order: ${criteria.orderBy}`);
  }

  // :: Conditions (also for the mappings that filter a collection of visits)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnVisit>): Condition {
    return cq.criteria instanceof VisitCriteria ? VisitRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnVisit, criteria: VisitCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: VisitRepository

  newProjection(): Visit {
    return VisitRepository.newProjection();
  }

  fetchById(id: number, projection?: Visit | null): Promise<Visit | null> {
    return VisitRepository.fetchById(this, id, projection);
  }

  count(criteria: VisitCriteria): Promise<number> {
    return this.countWhere(VisitRepositoryImpl.QUERY, (t, ctx) => VisitRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: VisitCriteria, offset = 0, limit = 0): Promise<Visit[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      VisitRepositoryImpl.QUERY,
      projection,
      (t, ctx) => VisitRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => VisitRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  // :: Aggregates (the reports)

  /** Plain columns grouped by `Select.groupBy` (thousands of groups: `aggregate`'s JSON per group would cost more). */
  async countsByDay(criteria: VisitCriteria): Promise<VisitDayCounts[]> {
    const t = EN_VISIT.as('v');
    const day = isoDate(t.START);
    const firstService = sql`(SELECT first_vs.service_id FROM visit_services first_vs WHERE first_vs.visit_id = ${t.ID} ORDER BY first_vs.pos LIMIT 1)`;
    const rows = await select(day.as('day'), firstService.as('first_service_id'), count().as('count'))
      .from(t)
      .where(VisitRepositoryImpl.conditions(t, criteria, this.queryContext()))
      .groupBy(inline('1'), inline('2'))
      .orderBy(inline('1').asc(), inline('2').asc())
      .fetch(this.executor);
    return rows.map((row) => ({
      day: String(row['day']),
      firstServiceId: row['first_service_id'] == null ? null : Number(row['first_service_id']),
      count: Number(row['count']),
    }));
  }

  async serviceLines(criteria: VisitCriteria): Promise<VisitServiceLines[]> {
    const v = EN_VISIT.as('line_visit');
    const p = EN_PET.as('line_pet');
    const rows = await VisitServiceMapping.QUERY.aggregate(
      {
        groupBy: {
          unitId: { over: () => v.UNIT_ID, kind: 'i64' },
          serviceId: { over: (s) => s.SERVICE_ID, kind: 'i64' },
          size: { over: () => p.SIZE, kind: 'str' },
        },
        measures: {
          lines: Measure.count(),
          // the first line in (visit, position) order, as one comparable number
          firstLine: Measure.min((s) => sql`${v.ID}::bigint * ${inline(String(LINE_SPAN))} + ${s.POS}`),
        },
        where: (s, q, ctx) =>
          q
            .join(v, s.VISIT_ID.eq(v.ID))
            .join(p, p.ID.eq(v.PET_ID))
            .where(s.SERVICE_ID.isNotNull(), VisitRepositoryImpl.conditions(v, criteria, ctx)),
        orderBy: [{ by: 'unitId' }, { by: 'firstLine' }],
      },
      this.options(),
    );
    return rows.map((row) => ({
      unitId: Number(row.unitId),
      serviceId: Number(row.serviceId),
      size: String(row.size) as VisitServiceLines['size'],
      lines: Number(row.lines),
      firstVisitId: Math.floor(Number(row.firstLine) / LINE_SPAN),
      firstPosition: Number(row.firstLine) % LINE_SPAN,
    }));
  }

  /** Plain columns grouped by `Select.groupBy` (a join and a distinct count: as fast as the hand-written statement). */
  async visitedPetsByBreed(criteria: VisitCriteria): Promise<VisitedBreed[]> {
    const t = EN_VISIT.as('v');
    const p = EN_PET.as('p');
    const rows = await select(p.BREED_ID, sql`count(DISTINCT ${p.ID})`.as('pets'))
      .from(t)
      .join(p, p.ID.eq(t.PET_ID))
      .where(p.BREED_ID.isNotNull(), VisitRepositoryImpl.conditions(t, criteria, this.queryContext()))
      .groupBy(p.BREED_ID)
      .orderBy(p.BREED_ID.asc())
      .fetch(this.executor);
    return rows.map((row) => ({ breedId: Number(row['breed_id']), pets: Number(row['pets']) }));
  }

  async insert(visit: Visit): Promise<boolean> {
    visit.id ??= await nextval(this.executor, SQ_VISIT);
    const step = insertInto(EN_VISIT).set(EN_VISIT.ID, visit.id);
    if (visit.unit?.id != null) step.set(EN_VISIT.UNIT_ID, visit.unit.id);
    if (visit.pet?.id != null) step.set(EN_VISIT.PET_ID, visit.pet.id);
    if (visit.professional?.id != null) step.set(EN_VISIT.PROFESSIONAL_ID, visit.professional.id);
    if (visit.start != null) step.set(EN_VISIT.START, visit.start);
    if (visit.end != null) step.set(EN_VISIT.END, visit.end);
    if (visit.status != null) step.set(EN_VISIT.STATUS, visit.status);
    this.setTranslated(step, notesOf(EN_VISIT), visit.notes ?? '', true);
    const inserted = (await this.execute(step)) > 0;
    // the activity days of the pet's customer
    if (inserted && visit.pet?.id != null) await this.changedOwner(visit.pet.id);
    if (inserted) await this.changed('visits', [visit.id]);
    if (inserted) {
      await this.insertChildren(EN_VISIT_SERVICE, (t) => t.VISIT_ID, visit.id, visit.services, setService);
      await this.insertChildren(
        EN_VISIT_EVENT,
        (t) => t.VISIT_ID,
        visit.id,
        visit.events,
        (s, t, e) => this.setEvent(s, t, e),
      );
    }
    return inserted;
  }

  async update(newBean: Visit, oldBean?: Visit | null, projection?: Visit | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Visit');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_VISIT).set(EN_VISIT.ID, id);
    let hasChanges = false;
    // the activity days of the customer of the visit's pet (read before: the pet may change), and of the new pet's
    const fields: ((v: Visit) => unknown)[] = [(v) => v.pet?.id, (v) => v.start, (v) => v.status];
    const touches = fields.some((field) => changed(newBean, oldBean, projection, field));
    if (touches) await this.changedOwners(select(EN_VISIT.ID).from(EN_VISIT).where(EN_VISIT.ID.eq(id)));
    if (touches && newBean.pet?.id != null) await this.changedOwner(newBean.pet.id);
    if (changed(newBean, oldBean, projection, (v) => v.unit?.id)) {
      step.set(EN_VISIT.UNIT_ID, newBean.unit?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (v) => v.pet?.id)) {
      step.set(EN_VISIT.PET_ID, newBean.pet?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (v) => v.professional?.id)) {
      step.set(EN_VISIT.PROFESSIONAL_ID, newBean.professional?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (v) => v.start)) {
      step.set(EN_VISIT.START, newBean.start ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (v) => v.end)) {
      step.set(EN_VISIT.END, newBean.end ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (v) => v.status)) {
      step.set(EN_VISIT.STATUS, newBean.status ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (v) => v.notes)) {
      this.setTranslated(step, notesOf(EN_VISIT), newBean.notes ?? '', false);
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(step.where(EN_VISIT.ID.eq(id)))) > 0;
    // the owned lists: the services rewritten when projected and changed; the events compared by position
    if (changed(newBean, oldBean, projection, servicesOf)) {
      await this.replaceChildren(EN_VISIT_SERVICE, (t) => t.VISIT_ID, id, newBean.services, setService);
      updated = true;
    }
    if (changed(newBean, oldBean, projection, eventsOf)) {
      await this.writeEvents(id, newBean.events ?? [], oldBean?.events);
      updated = true;
    }
    // the visit's facts
    if (updated) await this.changed('visits', [id]);
    return updated;
  }

  async delete(criteria: VisitCriteria): Promise<number> {
    // visits go by any of their fields, but not by none: empty criteria would delete the whole schedule
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Visit without any criterion');
    const keys = () =>
      select(EN_VISIT.ID)
        .from(EN_VISIT)
        .where(VisitRepositoryImpl.conditions(EN_VISIT, criteria, this.queryContext()));
    // the activity days of the customers of the visits' pets, and the facts the search side deletes, read before they go
    await this.changedOwners(keys());
    await this.changedOf('visits', keys());
    await this.deleteChildrenWhere(EN_VISIT_SERVICE, (t) => t.VISIT_ID, keys());
    await this.deleteChildrenWhere(EN_VISIT_EVENT, (t) => t.VISIT_ID, keys());
    return this.execute(deleteFrom(EN_VISIT).where(VisitRepositoryImpl.conditions(EN_VISIT, criteria, this.queryContext())));
  }

  // :: The search side: a visit is activity of its pet's customer

  /** Reports the customer of a pet. */
  private changedOwner(petId: number): Promise<void> {
    return this.changedOf('customers', select(EN_PET.CUSTOMER_ID).from(EN_PET).where(EN_PET.ID.eq(petId)));
  }

  /** Reports the customers of the pets of some visits (`visits`: the select of their keys), read before a write. */
  private changedOwners(visits: Select): Promise<void> {
    const pets = select(EN_VISIT.PET_ID).from(EN_VISIT).where(EN_VISIT.ID.in(visits));
    return this.changedOf('customers', select(EN_PET.CUSTOMER_ID).from(EN_PET).where(EN_PET.ID.in(pets)));
  }

  // :: The timeline

  /**
   * Writes the events by position (`diffChildren`): without the old list (not fetched), rewritten; otherwise the
   * changed positions updated (the note, when changed, in the request's language column: the other languages keep
   * theirs), the new ones inserted and the missing ones deleted.
   */
  private async writeEvents(id: number, events: readonly VisitEvent[], before: readonly VisitEvent[] | undefined): Promise<void> {
    const t = EN_VISIT_EVENT;
    await diffChildren(this.executor, {
      table: t,
      ownerColumn: t.VISIT_ID,
      ownerKey: id,
      positionColumn: t.POS,
      oldItems: before,
      newItems: events,
      changed: (event, old) => JSON.stringify(eventValue(event)) !== JSON.stringify(eventValue(old)),
      write: (row, event, old) => {
        if (old === undefined) return this.setEvent(row, t, event);
        row
          .set(t.AT, event.at ?? null)
          .set(t.STATUS, event.status ?? null)
          .set(t.USER_ID, event.user?.id ?? null);
        if (event.note !== old.note) this.setTranslated(row, eventNoteOf(t), event.note ?? '', false);
      },
    });
  }

  /** An event's columns (a note in the three languages, `noteTexts`, goes to the three columns). */
  private setEvent(step: ColumnSetter, t: EnVisitEvent, event: VisitEvent): void {
    step
      .set(t.AT, event.at ?? null)
      .set(t.STATUS, event.status ?? null)
      .set(t.USER_ID, event.user?.id ?? null);
    if (event.noteTexts) step.set(t.NOTE, event.noteTexts.en).set(t.NOTE_PT, event.noteTexts.pt).set(t.NOTE_IT, event.noteTexts.it);
    else this.setTranslated(step, eventNoteOf(t), event.note ?? '', true);
  }
}

/** A service line's columns. */
function setService(step: ColumnSetter, t: EnVisitService, item: VisitService): void {
  step.set(t.SERVICE_ID, item.service?.id ?? null);
}

/** The visits' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnVisit,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: VisitCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.visitId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.PET_ID, criteria.petId()),
      CriterionTranslator.translate(t.PROFESSIONAL_ID, criteria.professionalId()),
      CriterionTranslator.translate(t.STATUS, criteria.status()),
      CriterionTranslator.translate(t.START, criteria.start()),
      CriterionTranslator.anyOf(criteria.anyOf() as VisitCriteria[], (group) => this.apply(group)),
    ]);
  }
}
