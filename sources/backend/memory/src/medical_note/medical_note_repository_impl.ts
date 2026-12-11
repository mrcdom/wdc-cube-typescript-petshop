/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The medical notes in memory: translatable HTML; the attachments are a value of the row.
 */
import { MedicalNote, MedicalNoteCriteria, MedicalNoteOrderBy, MedicalNoteRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import type { StoredRow } from '../tables';
import { UserRepositoryImpl } from '../user/user_repository_impl';

type NoteRow = StoredRow<'medical_notes'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

export class MedicalNoteRepositoryImpl extends MemoryRepositoryBase<MedicalNote, MedicalNoteCriteria, number> implements MedicalNoteRepository {
  static readonly QUERY: MemoryQuery<MedicalNote, NoteRow> = new MemoryQueryBuilder<MedicalNote, NoteRow>()
    .setBeanFactory(() => new MedicalNote())
    .setTable(MemoryScope.source((db) => db.tables.medical_notes))
    .setOrdering((criteria) => MedicalNoteRepositoryImpl.orderingOf(criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'date',
      (b) => b.date,
      (b, v) => (b.date = v),
      (r) => r.date,
    )
    .addStr(
      'html',
      (b) => b.html,
      (b, v) => (b.html = v),
      (r) => translated(r, 'html'),
    )
    .addField(
      'attachmentIds',
      (b) => b.attachmentIds,
      (b, v) => (b.attachmentIds = v),
      (r) => r.attachmentIds,
      [],
    )
    .lazy((qb) => {
      qb.addBeanField(
        'pet',
        (b) => b.pet,
        (b, v) => (b.pet = v),
        PetRepositoryImpl.QUERY,
        { parent: (r) => r.petId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.petId),
      );
      qb.addBeanField(
        'vet',
        (b) => b.vet,
        (b, v) => (b.vet = v),
        UserRepositoryImpl.QUERY,
        { parent: (r) => r.vetId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.vetId),
      );
    })
    .lazy((qb) => MedicalNoteRepositoryImpl.applyConditions(qb))
    .build();

  /** `MOST_RECENT_FIRST`: by date, most recent first; none: by key. Ties by key. */
  static orderingOf(criteria: unknown): SortKey<NoteRow>[] {
    if (criteria instanceof MedicalNoteCriteria && criteria.orderBy === MedicalNoteOrderBy.MOST_RECENT_FIRST) {
      return [MemoryOrder.desc((r) => r.date), MemoryOrder.asc((r) => r.id)];
    }
    if (criteria instanceof MedicalNoteCriteria && criteria.orderBy) throw new InvalidRequestException(`medical notes: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<MedicalNote, NoteRow>): void {
    qb.addCriterion('noteId', (r) => r.id)
      .addCriterion('petId', (r) => r.petId)
      .addCriterion('vetId', (r) => r.vetId)
      .addCriterion('date', (r) => r.date);
  }

  // :: MedicalNoteRepository

  newProjection(): MedicalNote {
    return MedicalNoteRepository.newProjection();
  }

  fetchById(id: number, projection?: MedicalNote | null): Promise<MedicalNote | null> {
    return MedicalNoteRepository.fetchById(this, id, projection);
  }

  async count(criteria: MedicalNoteCriteria): Promise<number> {
    return this.inScope(() => MedicalNoteRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: MedicalNoteCriteria, offset = 0, limit = 0): Promise<MedicalNote[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => MedicalNoteRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  async insert(note: MedicalNote): Promise<boolean> {
    const table = this.db.tables.medical_notes;
    note.id ??= table.nextId();
    const row: Record<string, unknown> = {
      id: note.id,
      petId: note.pet?.id ?? null,
      date: note.date ?? null,
      vetId: note.vet?.id ?? null,
      attachmentIds: note.attachmentIds ?? [],
    };
    this.setTranslated(row, 'html', note.html, true);
    table.insert(row as unknown as NoteRow);
    return true;
  }

  async update(newBean: MedicalNote, oldBean?: MedicalNote | null, projection?: MedicalNote | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of MedicalNote');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (n) => n.pet?.id)) changes['petId'] = newBean.pet?.id ?? null;
    if (changed(newBean, oldBean, projection, (n) => n.date)) changes['date'] = newBean.date ?? null;
    if (changed(newBean, oldBean, projection, (n) => n.vet?.id)) changes['vetId'] = newBean.vet?.id ?? null;
    if (changed(newBean, oldBean, projection, (n) => n.html)) this.setTranslated(changes, 'html', newBean.html, false);
    if (changed(newBean, oldBean, projection, (n) => n.attachmentIds)) changes['attachmentIds'] = newBean.attachmentIds ?? [];
    if (Object.keys(changes).length === 0) return false;
    return this.db.tables.medical_notes.patch(id, changes as Partial<NoteRow>);
  }

  async delete(criteria: MedicalNoteCriteria): Promise<number> {
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of MedicalNote without any criterion');
    const rows = this.inScope(() => MedicalNoteRepositoryImpl.QUERY.rows(criteria));
    for (const row of rows) this.db.tables.medical_notes.delete(row.id);
    return rows.length;
  }
}
