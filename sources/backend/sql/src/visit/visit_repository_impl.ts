/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The visits of the schedule over SQL, with their services and their timeline (child tables, in cascade);
 * translatable notes (the visit's and each event's).
 */
import {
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
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  sql,
  update,
  type Condition,
  type Insert,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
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
import { visitStatusOf } from './visit_status';

const changed = Repository.changed;
const { isoDate, isoMinute, translated } = SqlRepositoryBase;
const notesOf = (t: EnVisit): TranslatedColumns => [t.NOTES, t.NOTES_PT, t.NOTES_IT];

/** The owned lists as values (what `update` compares to decide whether to write them). */
const servicesOf = (v: Visit) => v.services?.map((s) => s.service?.id);
const eventsOf = (v: Visit) => v.events?.map(eventValue);
const eventValue = (e: VisitEvent) => [e.at, e.status, e.user?.id, e.note];

export class VisitRepositoryImpl extends SqlRepositoryBase<Visit, VisitCriteria, number> implements VisitRepository {
  static readonly QUERY: JsonQuery<Visit, EnVisit> = new JsonQueryBuilder<Visit, EnVisit>()
    .setAlias('v')
    .setBeanFactory(() => new Visit())
    .setTableFactory((alias) => EN_VISIT.as(alias))
    .setOrdering((t, criteria) => VisitRepositoryImpl.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'start',
      (b) => b.start,
      (b, v) => (b.start = v),
      (t) => isoMinute(t.START),
    )
    .addStr(
      'end',
      (b) => b.end,
      (b, v) => (b.end = v),
      (t) => isoMinute(t.END),
    )
    .addEnm(
      'status',
      (b) => b.status,
      (b, v) => (b.status = v),
      'scheduled',
      visitStatusOf,
      (t) => t.STATUS,
    )
    .addStr(
      'notes',
      (b) => b.notes,
      (b, v) => (b.notes = v),
      (t) => translated(notesOf(t)),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'unit',
        (b) => b.unit,
        (b, v) => (b.unit = v),
        UnitRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().UNIT_ID), UnitRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.UNIT_ID),
      );
      qb.addBeanField(
        'pet',
        (b) => b.pet,
        (b, v) => (b.pet = v),
        PetRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().PET_ID), PetRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.PET_ID),
      );
      qb.addBeanField(
        'professional',
        (b) => b.professional,
        (b, v) => (b.professional = v),
        UserRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().PROFESSIONAL_ID), UserRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.PROFESSIONAL_ID),
      );
      qb.addBeanListField(
        'services',
        (b) => b.services,
        (b, v) => (b.services = v),
        VisitServiceMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().VISIT_ID.eq(cq.getSuperTable().ID), VisitServiceMapping.applyConditions(cq)),
      );
      qb.addBeanListField(
        'events',
        (b) => b.events,
        (b, v) => (b.events = v),
        VisitEventMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().VISIT_ID.eq(cq.getSuperTable().ID)),
      );
    })
    .build();

  /** By key; `BY_START`: by start, then by professional. */
  static orderingOf(t: EnVisit, criteria: unknown): SortField[] {
    if (!(criteria instanceof VisitCriteria) || !criteria.orderBy) return [t.ID.asc()];
    if (criteria.orderBy === VisitOrderBy.BY_START) return [t.START.asc(), t.PROFESSIONAL_ID.asc(), t.ID.asc()];
    throw new InvalidRequestException(`visits: unknown order: ${criteria.orderBy}`);
  }

  // :: Conditions (also for the mappings that filter a collection of visits)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnVisit>): Condition {
    return cq.criteria instanceof VisitCriteria ? VisitRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnVisit, criteria: VisitCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: VisitRepository

  newProjection(): Visit {
    return VisitRepository.newProjection();
  }

  fetchById(id: number, projection?: Visit | null): Promise<Visit | null> {
    return VisitRepository.fetchById(this, id, projection);
  }

  count(criteria: VisitCriteria): Promise<number> {
    return this.countWhere(EN_VISIT, (t) => VisitRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: VisitCriteria, offset = 0, limit = 0): Promise<Visit[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(VisitRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => VisitRepositoryImpl.conditions(x, criteria),
        (x) => VisitRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  // :: Aggregates (the reports)

  async countsByDay(criteria: VisitCriteria): Promise<VisitDayCounts[]> {
    const t = EN_VISIT.as('v');
    const rows = await this.aggregate(
      () =>
        select(
          isoDate(t.START).as('day'),
          sql`(SELECT first_vs.service_id FROM visit_services first_vs WHERE first_vs.visit_id = ${t.ID} ORDER BY first_vs.pos LIMIT 1)`.as('first_service_id'),
          sql`count(*)`.as('count'),
        )
          .from(t)
          .where(VisitRepositoryImpl.conditions(t, criteria)),
      [1, 2],
      ['1', '2'],
    );
    return rows.map((row) => ({
      day: String(row['day']),
      firstServiceId: row['first_service_id'] == null ? null : Number(row['first_service_id']),
      count: Number(row['count']),
    }));
  }

  async serviceLines(criteria: VisitCriteria): Promise<VisitServiceLines[]> {
    const t = EN_VISIT.as('v');
    const s = EN_VISIT_SERVICE.as('vs');
    const p = EN_PET.as('p');
    const rows = await this.aggregate(
      () =>
        select(
          t.UNIT_ID,
          s.SERVICE_ID,
          p.SIZE,
          sql`count(*)`.as('lines'),
          sql`min(${t.ID})`.as('first_visit_id'),
          sql`(array_agg(${s.POS} ORDER BY ${t.ID}, ${s.POS}))[1]`.as('first_position'),
        )
          .from(s, t, p)
          .where(s.VISIT_ID.eq(t.ID), p.ID.eq(t.PET_ID), s.SERVICE_ID.isNotNull(), VisitRepositoryImpl.conditions(t, criteria)),
      [1, 2, 3],
      ['1', '5', '6'],
    );
    return rows.map((row) => ({
      unitId: Number(row['unit_id']),
      serviceId: Number(row['service_id']),
      size: String(row['size']) as VisitServiceLines['size'],
      lines: Number(row['lines']),
      firstVisitId: Number(row['first_visit_id']),
      firstPosition: Number(row['first_position']),
    }));
  }

  async visitedPetsByBreed(criteria: VisitCriteria): Promise<VisitedBreed[]> {
    const t = EN_VISIT.as('v');
    const p = EN_PET.as('p');
    const rows = await this.aggregate(
      () =>
        select(p.BREED_ID, sql`count(DISTINCT ${p.ID})`.as('pets'))
          .from(t, p)
          .where(p.ID.eq(t.PET_ID), p.BREED_ID.isNotNull(), VisitRepositoryImpl.conditions(t, criteria)),
      [1],
      ['1'],
    );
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
    const inserted = (await this.execute(() => step)) > 0;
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
    let updated = hasChanges && (await this.execute(() => step.where(EN_VISIT.ID.eq(id)))) > 0;
    // the owned lists: the services rewritten when projected and changed; the events compared by position
    if (changed(newBean, oldBean, projection, servicesOf)) {
      await this.replaceChildren(EN_VISIT_SERVICE, (t) => t.VISIT_ID, id, newBean.services, setService);
      updated = true;
    }
    if (changed(newBean, oldBean, projection, eventsOf)) {
      await this.writeEvents(id, newBean.events ?? [], oldBean?.events);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: VisitCriteria): Promise<number> {
    // visits go by any of their fields, but not by none: empty criteria would delete the whole schedule
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Visit without any criterion');
    const keys = () => select(EN_VISIT.ID).from(EN_VISIT).where(VisitRepositoryImpl.conditions(EN_VISIT, criteria));
    await this.deleteChildrenWhere(EN_VISIT_SERVICE, (t) => t.VISIT_ID, keys);
    await this.deleteChildrenWhere(EN_VISIT_EVENT, (t) => t.VISIT_ID, keys);
    return this.execute(() => deleteFrom(EN_VISIT).where(VisitRepositoryImpl.conditions(EN_VISIT, criteria)));
  }

  // :: The timeline

  /**
   * Writes the events by position: without the old list (not fetched), rewritten; otherwise the changed positions
   * updated (the note, when changed, in the request's language column: the other languages keep theirs), the new
   * ones inserted and the missing ones deleted.
   */
  private async writeEvents(id: number, events: readonly VisitEvent[], before: readonly VisitEvent[] | undefined): Promise<void> {
    if (before == null) {
      await this.replaceChildren(
        EN_VISIT_EVENT,
        (t) => t.VISIT_ID,
        id,
        events,
        (s, t, e) => this.setEvent(s, t, e),
      );
      return;
    }
    const t = EN_VISIT_EVENT;
    for (let i = 0; i < Math.max(events.length, before.length); i++) {
      const position = i + 1;
      const event = events[i];
      const old = before[i];
      if (event === undefined) {
        await this.execute(() => deleteFrom(t).where(t.VISIT_ID.eq(id), t.POS.eq(position)));
      } else if (old === undefined) {
        const step = insertInto(t).set(t.VISIT_ID, id).set(t.POS, position);
        this.setEvent(step, t, event);
        await this.execute(() => step);
      } else if (JSON.stringify(eventValue(event)) !== JSON.stringify(eventValue(old))) {
        const step = update(t)
          .set(t.AT, event.at ?? null)
          .set(t.STATUS, event.status ?? null)
          .set(t.USER_ID, event.user?.id ?? null);
        if (event.note !== old.note) this.setTranslated(step, eventNoteOf(t), event.note ?? '', false);
        await this.execute(() => step.where(t.VISIT_ID.eq(id), t.POS.eq(position)));
      }
    }
  }

  /** An event's columns (a note in the three languages, `noteTexts`, goes to the three columns). */
  private setEvent(step: Insert, t: EnVisitEvent, event: VisitEvent): void {
    step
      .set(t.AT, event.at ?? null)
      .set(t.STATUS, event.status ?? null)
      .set(t.USER_ID, event.user?.id ?? null);
    if (event.noteTexts) step.set(t.NOTE, event.noteTexts.en).set(t.NOTE_PT, event.noteTexts.pt).set(t.NOTE_IT, event.noteTexts.it);
    else this.setTranslated(step, eventNoteOf(t), event.note ?? '', true);
  }
}

/** A service line's columns. */
function setService(step: Insert, t: EnVisitService, item: VisitService): void {
  step.set(t.SERVICE_ID, item.service?.id ?? null);
}

/** The visits' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnVisit) {}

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
