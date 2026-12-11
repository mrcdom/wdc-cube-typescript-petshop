/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The visits of the schedule in memory, with their services and their timeline (child tables, in cascade);
 * translatable notes (the visit's and each event's).
 */
import { VISIT_STATUS_VALUES, Visit,
  VisitCriteria,
  VisitOrderBy,
  VisitRepository,
  type ChildRow,
  type VisitDayCounts,
  type VisitedBreed,
  type VisitEvent,
  type VisitService,
  type VisitServiceLines, } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { diffChildren, Measure, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { tableIndex } from '../base/table_index';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import { childKey, type MemoryDb, type StoredRow } from '../tables';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { VisitEventMapping } from './visit_event_mapping';
import { VisitServiceMapping } from './visit_service_mapping';

type VisitRow = StoredRow<'visits'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

/** `serviceLines`' first line as one number: visit key × `LINE_SPAN` + position (a visit has fewer lines). */
const LINE_SPAN = 1_000_000;

/** The visit of a service line (the index of a visit's lines). */
const visitOfLine = (r: ChildRow) => r['visitId'];
/** The visit's first service line (the smallest position), or none. */
function firstLine(db: MemoryDb, visitId: number): ChildRow | undefined {
  let first: ChildRow | undefined;
  for (const line of tableIndex(db.child('visit_services'), visitOfLine).get(visitId)) if (!first || (line['pos'] as number) < (first['pos'] as number)) first = line;
  return first;
}

/** The owned lists as values (what `update` compares to decide whether to write them). */
const servicesOf = (v: Visit) => v.services?.map((s) => s.service?.id);
const eventsOf = (v: Visit) => v.events?.map(eventValue);
const eventValue = (e: VisitEvent) => [e.at, e.status, e.user?.id, e.note];
const serviceRow = (item: VisitService): ChildRow => ({ serviceId: item.service?.id ?? null });

export class VisitRepositoryImpl extends MemoryRepositoryBase<Visit, VisitCriteria, number> implements VisitRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<Visit, VisitRow> = new MemoryQueryBuilder<Visit, VisitRow>()
    .setBeanFactory(() => new Visit())
    .setTable((ctx) => ctx.ambient.db.tables.visits)
    .setOrdering((criteria) => VisitRepositoryImpl.orderingOf(criteria))
    .addI64('id',     (r) => r.id)
    .addStr('start',  (r) => r.start)
    .addStr('end',    (r) => r.end)
    .addEnm('status', VISIT_STATUS_VALUES, (r) => r.status)
    .addStr('notes',  (r, ctx) => translated(r, 'notes', ctx))
    .lazy((qb) => qb
      .addBeanField    ('unit',         UnitRepositoryImpl.QUERY,  { parent: (r) => r.unitId, child: (r) => r.id },         UnitRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r.unitId))
      .addBeanField    ('pet',          PetRepositoryImpl.QUERY,   { parent: (r) => r.petId, child: (r) => r.id },          PetRepositoryImpl.QUERY.applyConditions,  (k) => k.addI64('id', (r) => r.petId))
      .addBeanField    ('professional', UserRepositoryImpl.QUERY,  { parent: (r) => r.professionalId, child: (r) => r.id }, UserRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r.professionalId))
      .addBeanListField('services',     VisitServiceMapping.QUERY, { parent: (r) => r.id, child: (r) => r['visitId'] })
      .addBeanListField('events',       VisitEventMapping.QUERY,   { parent: (r) => r.id, child: (r) => r['visitId'] }))
    .lazy((qb) => VisitRepositoryImpl.applyConditions(qb))
    .build();

  /** By key; `BY_START`: by start, then by professional. */
  static orderingOf(criteria: unknown): SortKey<VisitRow>[] {
    if (!(criteria instanceof VisitCriteria) || !criteria.orderBy) return [MemoryOrder.asc((r) => r.id)];
    if (criteria.orderBy === VisitOrderBy.BY_START) {
      return [MemoryOrder.asc((r) => r.start), MemoryOrder.asc((r) => r.professionalId), MemoryOrder.asc((r) => r.id)];
    }
    throw new InvalidRequestException(`visits: unknown order: ${criteria.orderBy}`);
  }

  // :: Conditions (the criteria's fields over the row; a collection of visits filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Visit, VisitRow>): void {
    qb.addKeyCriterion('visitId', (r) => r.id)
      .addCriterion('unitId', (r) => r.unitId)
      .addCriterion('petId', (r) => r.petId)
      .addCriterion('professionalId', (r) => r.professionalId)
      .addCriterion('status', (r) => r.status)
      .addCriterion('start', (r) => r.start);
  }

  // :: VisitRepository

  newProjection(): Visit {
    return VisitRepository.newProjection();
  }

  fetchById(id: number, projection?: Visit | null): Promise<Visit | null> {
    return VisitRepository.fetchById(this, id, projection);
  }

  // :: Aggregates (the reports): the same groups and order as SQL's

  async countsByDay(criteria: VisitCriteria): Promise<VisitDayCounts[]> {
    const rows = VisitRepositoryImpl.QUERY.aggregate(
      {
        groupBy: {
          day: (r) => r.start.slice(0, 10),
          firstServiceId: (r, ctx) => (firstLine(ctx.ambient.db, r.id)?.['serviceId'] as number | null | undefined) ?? null,
        },
        measures: { count: Measure.count() },
        where: criteria,
      },
      this.options(),
    );
    return rows.map((row) => ({
      day: String(row.day),
      firstServiceId: row.firstServiceId == null ? null : Number(row.firstServiceId),
      count: Number(row.count),
    }));
  }

  async serviceLines(criteria: VisitCriteria): Promise<VisitServiceLines[]> {
    const visits = this.#visitsOf(criteria);
    const pets = this.db.tables.pets;
    const visitOf = (line: ChildRow) => visits.get(line['visitId'] as number);
    const rows = VisitServiceMapping.QUERY.aggregate(
      {
        groupBy: { unitId: (l) => visitOf(l)!.unitId, serviceId: (l) => l['serviceId'], size: (l) => pets.get(visitOf(l)!.petId)!.size },
        measures: {
          lines: Measure.count(),
          // the first line in (visit, position) order, as one comparable number (as SQL)
          firstLine: Measure.min((l) => (l['visitId'] as number) * LINE_SPAN + (l['pos'] as number)),
        },
        where: (l) => l['serviceId'] != null && visitOf(l) !== undefined && pets.get(visitOf(l)!.petId) !== undefined,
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

  async visitedPetsByBreed(criteria: VisitCriteria): Promise<VisitedBreed[]> {
    const pets = this.db.tables.pets;
    const rows = VisitRepositoryImpl.QUERY.aggregate(
      {
        groupBy: { breedId: (r) => pets.get(r.petId)?.breedId ?? null },
        measures: { pets: Measure.countDistinct((r) => r.petId) },
        where: criteria,
      },
      this.options(),
    );
    return rows.filter((row) => row.breedId != null).map((row) => ({ breedId: Number(row.breedId), pets: Number(row.pets) }));
  }

  /** The visits the criteria select, by key. */
  #visitsOf(criteria: VisitCriteria): Map<number, VisitRow> {
    return new Map(VisitRepositoryImpl.QUERY.rows(criteria, null, this.options()).map((r) => [r.id, r]));
  }

  async count(criteria: VisitCriteria): Promise<number> {
    return VisitRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options() });
  }

  async fetch(criteria: VisitCriteria, offset = 0, limit = 0): Promise<Visit[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return VisitRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options() });
  }

  async insert(visit: Visit): Promise<boolean> {
    const table = this.db.tables.visits;
    visit.id ??= table.nextId();
    const row: Record<string, unknown> = {
      id: visit.id,
      unitId: visit.unit?.id ?? null,
      petId: visit.pet?.id ?? null,
      professionalId: visit.professional?.id ?? null,
      start: visit.start ?? null,
      end: visit.end ?? null,
      status: visit.status ?? null,
    };
    this.setTranslated(row, 'notes', visit.notes ?? '', true);
    table.insert(row as unknown as VisitRow);
    this.insertChildren(this.db.child('visit_services'), 'visitId', visit.id, visit.services, serviceRow);
    this.insertChildren(this.db.child('visit_events'), 'visitId', visit.id, visit.events, (e) => this.eventRow(e));
    return true;
  }

  async update(newBean: Visit, oldBean?: Visit | null, projection?: Visit | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Visit');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.visits.has(id)) return false;
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (v) => v.unit?.id)) changes['unitId'] = newBean.unit?.id ?? null;
    if (changed(newBean, oldBean, projection, (v) => v.pet?.id)) changes['petId'] = newBean.pet?.id ?? null;
    if (changed(newBean, oldBean, projection, (v) => v.professional?.id)) changes['professionalId'] = newBean.professional?.id ?? null;
    if (changed(newBean, oldBean, projection, (v) => v.start)) changes['start'] = newBean.start ?? null;
    if (changed(newBean, oldBean, projection, (v) => v.end)) changes['end'] = newBean.end ?? null;
    if (changed(newBean, oldBean, projection, (v) => v.status)) changes['status'] = newBean.status ?? null;
    if (changed(newBean, oldBean, projection, (v) => v.notes)) this.setTranslated(changes, 'notes', newBean.notes ?? '', false);
    let updated = Object.keys(changes).length > 0 && this.db.tables.visits.patch(id, changes as Partial<VisitRow>);
    // the owned lists: the services rewritten when projected and changed; the events compared by position
    if (changed(newBean, oldBean, projection, servicesOf)) {
      this.replaceChildren(this.db.child('visit_services'), 'visitId', id, newBean.services, serviceRow);
      updated = true;
    }
    if (changed(newBean, oldBean, projection, eventsOf)) {
      this.writeEvents(id, newBean.events ?? [], oldBean?.events);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: VisitCriteria): Promise<number> {
    // visits go by any of their fields, but not by none: empty criteria would delete the whole schedule
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Visit without any criterion');
    const ids = VisitRepositoryImpl.QUERY.rows(criteria, null, this.options()).map((r) => r.id);
    this.deleteChildren(this.db.child('visit_services'), 'visitId', ids);
    this.deleteChildren(this.db.child('visit_events'), 'visitId', ids);
    for (const id of ids) this.db.tables.visits.delete(id);
    return ids.length;
  }

  // :: The timeline

  /**
   * Writes the events by position (`diffChildren`): without the old list (not fetched), rewritten; otherwise the
   * changed positions patched (the note, when changed, in the request's language column: the other languages keep
   * theirs), the new ones inserted and the missing ones deleted.
   */
  private writeEvents(id: number, events: readonly VisitEvent[], before: readonly VisitEvent[] | undefined): void {
    const table = this.db.child('visit_events');
    if (before == null) {
      this.replaceChildren(table, 'visitId', id, events, (e) => this.eventRow(e));
      return;
    }
    diffChildren({
      table,
      oldRows: table.filter((r) => r['visitId'] === id).sort((a, b) => (a['pos'] as number) - (b['pos'] as number)),
      newItems: events,
      write: (event, i, stored) => {
        const key = { visitId: id, pos: i + 1 };
        const old = before[i];
        if (stored === undefined || old === undefined) return { ...this.eventRow(event), ...key };
        if (JSON.stringify(eventValue(event)) === JSON.stringify(eventValue(old))) return { ...stored };
        const changes: ChildRow = { ...key, at: event.at ?? null, status: event.status ?? null, userId: event.user?.id ?? null };
        if (event.note !== old.note) this.setTranslated(changes, 'note', event.note ?? '', false);
        return changes;
      },
    });
  }

  /** An event's row (a note in the three languages, `noteTexts`, goes to the three columns). */
  private eventRow(event: VisitEvent): ChildRow {
    const row: ChildRow = { at: event.at ?? null, status: event.status ?? null, userId: event.user?.id ?? null };
    if (event.noteTexts) Object.assign(row, { note: event.noteTexts.en, note_pt: event.noteTexts.pt, note_it: event.noteTexts.it });
    else this.setTranslated(row, 'note', event.note ?? '', true);
    return row;
  }
}
