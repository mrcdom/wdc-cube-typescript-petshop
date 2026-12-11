/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The visits of the schedule in memory, with their services and their timeline (child tables, in cascade);
 * translatable notes (the visit's and each event's).
 */
import { Visit, VisitCriteria, VisitOrderBy, VisitRepository, type ChildRow, type VisitEvent, type VisitService } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import { childKey, type StoredRow } from '../tables';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { VisitEventMapping } from './visit_event_mapping';
import { VisitServiceMapping } from './visit_service_mapping';

type VisitRow = StoredRow<'visits'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

/** The owned lists as values (what `update` compares to decide whether to write them). */
const servicesOf = (v: Visit) => v.services?.map((s) => s.service?.id);
const eventsOf = (v: Visit) => v.events?.map(eventValue);
const eventValue = (e: VisitEvent) => [e.at, e.status, e.user?.id, e.note];
const serviceRow = (item: VisitService): ChildRow => ({ serviceId: item.service?.id ?? null });

export class VisitRepositoryImpl extends MemoryRepositoryBase<Visit, VisitCriteria, number> implements VisitRepository {
  static readonly QUERY: MemoryQuery<Visit, VisitRow> = new MemoryQueryBuilder<Visit, VisitRow>()
    .setBeanFactory(() => new Visit())
    .setTable(MemoryScope.source((db) => db.tables.visits))
    .setOrdering((criteria) => VisitRepositoryImpl.orderingOf(criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'start',
      (b) => b.start,
      (b, v) => (b.start = v),
      (r) => r.start,
    )
    .addStr(
      'end',
      (b) => b.end,
      (b, v) => (b.end = v),
      (r) => r.end,
    )
    .addEnm(
      'status',
      (b) => b.status,
      (b, v) => (b.status = v),
      (r) => r.status,
      'scheduled',
    )
    .addStr(
      'notes',
      (b) => b.notes,
      (b, v) => (b.notes = v),
      (r) => translated(r, 'notes'),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'unit',
        (b) => b.unit,
        (b, v) => (b.unit = v),
        UnitRepositoryImpl.QUERY,
        { parent: (r) => r.unitId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.unitId),
      );
      qb.addBeanField(
        'pet',
        (b) => b.pet,
        (b, v) => (b.pet = v),
        PetRepositoryImpl.QUERY,
        { parent: (r) => r.petId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.petId),
      );
      qb.addBeanField(
        'professional',
        (b) => b.professional,
        (b, v) => (b.professional = v),
        UserRepositoryImpl.QUERY,
        { parent: (r) => r.professionalId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.professionalId),
      );
      qb.addBeanListField(
        'services',
        (b) => b.services,
        (b, v) => (b.services = v),
        VisitServiceMapping.QUERY,
        { parent: (r) => r.id, child: (r) => r['visitId'] },
      );
      qb.addBeanListField(
        'events',
        (b) => b.events,
        (b, v) => (b.events = v),
        VisitEventMapping.QUERY,
        { parent: (r) => r.id, child: (r) => r['visitId'] },
      );
    })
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
    qb.addCriterion('visitId', (r) => r.id)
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

  async count(criteria: VisitCriteria): Promise<number> {
    return this.inScope(() => VisitRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: VisitCriteria, offset = 0, limit = 0): Promise<Visit[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => VisitRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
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
    const ids = this.inScope(() => VisitRepositoryImpl.QUERY.rows(criteria).map((r) => r.id));
    this.deleteChildren(this.db.child('visit_services'), 'visitId', ids);
    this.deleteChildren(this.db.child('visit_events'), 'visitId', ids);
    for (const id of ids) this.db.tables.visits.delete(id);
    return ids.length;
  }

  // :: The timeline

  /**
   * Writes the events by position: without the old list (not fetched), rewritten; otherwise the changed positions
   * updated (the note, when changed, in the request's language column: the other languages keep theirs), the new
   * ones inserted and the missing ones deleted.
   */
  private writeEvents(id: number, events: readonly VisitEvent[], before: readonly VisitEvent[] | undefined): void {
    const table = this.db.child('visit_events');
    if (before == null) {
      this.replaceChildren(table, 'visitId', id, events, (e) => this.eventRow(e));
      return;
    }
    for (let i = 0; i < Math.max(events.length, before.length); i++) {
      const position = i + 1;
      const event = events[i];
      const old = before[i];
      if (event === undefined) {
        table.delete(childKey(id, position));
      } else if (old === undefined) {
        table.insert({ ...this.eventRow(event), visitId: id, pos: position });
      } else if (JSON.stringify(eventValue(event)) !== JSON.stringify(eventValue(old))) {
        const changes: Record<string, unknown> = { at: event.at ?? null, status: event.status ?? null, userId: event.user?.id ?? null };
        if (event.note !== old.note) this.setTranslated(changes, 'note', event.note ?? '', false);
        table.patch(childKey(id, position), changes);
      }
    }
  }

  /** An event's row (a note in the three languages, `noteTexts`, goes to the three columns). */
  private eventRow(event: VisitEvent): ChildRow {
    const row: ChildRow = { at: event.at ?? null, status: event.status ?? null, userId: event.user?.id ?? null };
    if (event.noteTexts) Object.assign(row, { note: event.noteTexts.en, note_pt: event.noteTexts.pt, note_it: event.noteTexts.it });
    else this.setTranslated(row, 'note', event.note ?? '', true);
    return row;
  }
}
