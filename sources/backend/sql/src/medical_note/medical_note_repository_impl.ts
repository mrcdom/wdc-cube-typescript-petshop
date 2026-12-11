/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The medical notes over SQL: translatable HTML; the attachments are a JSON value.
 */
import { MedicalNote, MedicalNoteCriteria, MedicalNoteOrderBy, MedicalNoteRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  update,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { EN_MEDICAL_NOTE, SQ_MEDICAL_NOTE, type EnMedicalNote } from './en_medical_note';

const changed = Repository.changed;
const { isoMinute, json, jsonText, translated } = SqlRepositoryBase;
const htmlOf = (t: EnMedicalNote): TranslatedColumns => [t.HTML, t.HTML_PT, t.HTML_IT];

export class MedicalNoteRepositoryImpl extends SqlRepositoryBase<MedicalNote, MedicalNoteCriteria, number> implements MedicalNoteRepository {
  static readonly QUERY: JsonQuery<MedicalNote, EnMedicalNote> = new JsonQueryBuilder<MedicalNote, EnMedicalNote>()
    .setAlias('mn')
    .setBeanFactory(() => new MedicalNote())
    .setTableFactory((alias) => EN_MEDICAL_NOTE.as(alias))
    .setOrdering((t, criteria) => MedicalNoteRepositoryImpl.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'date',
      (b) => b.date,
      (b, v) => (b.date = v),
      (t) => isoMinute(t.DATE),
    )
    .addStr(
      'html',
      (b) => b.html,
      (b, v) => (b.html = v),
      (t) => translated(htmlOf(t)),
    )
    .addStr(
      'attachmentIds',
      (b) => (b.attachmentIds == null ? undefined : '[]'),
      (b, v) => (b.attachmentIds = json(v)),
      (t) => jsonText(t.ATTACHMENT_IDS),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'pet',
        (b) => b.pet,
        (b, v) => (b.pet = v),
        PetRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().PET_ID), PetRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.PET_ID),
      );
      qb.addBeanField(
        'vet',
        (b) => b.vet,
        (b, v) => (b.vet = v),
        UserRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().VET_ID), UserRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.VET_ID),
      );
    })
    .build();

  /** `MOST_RECENT_FIRST`: by date, most recent first; none: by key. Ties by key. */
  static orderingOf(t: EnMedicalNote, criteria: unknown): SortField[] {
    if (criteria instanceof MedicalNoteCriteria && criteria.orderBy === MedicalNoteOrderBy.MOST_RECENT_FIRST) return [t.DATE.desc(), t.ID.asc()];
    if (criteria instanceof MedicalNoteCriteria && criteria.orderBy) throw new InvalidRequestException(`medical notes: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of notes: a pet's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnMedicalNote>): Condition {
    return cq.criteria instanceof MedicalNoteCriteria ? MedicalNoteRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnMedicalNote, criteria: MedicalNoteCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: MedicalNoteRepository

  newProjection(): MedicalNote {
    return MedicalNoteRepository.newProjection();
  }

  fetchById(id: number, projection?: MedicalNote | null): Promise<MedicalNote | null> {
    return MedicalNoteRepository.fetchById(this, id, projection);
  }

  count(criteria: MedicalNoteCriteria): Promise<number> {
    return this.countWhere(EN_MEDICAL_NOTE, (t) => MedicalNoteRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: MedicalNoteCriteria, offset = 0, limit = 0): Promise<MedicalNote[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(MedicalNoteRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => MedicalNoteRepositoryImpl.conditions(x, criteria),
        (x) => MedicalNoteRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(note: MedicalNote): Promise<boolean> {
    note.id ??= await nextval(this.executor, SQ_MEDICAL_NOTE);
    const step = insertInto(EN_MEDICAL_NOTE).set(EN_MEDICAL_NOTE.ID, note.id);
    if (note.pet?.id != null) step.set(EN_MEDICAL_NOTE.PET_ID, note.pet.id);
    if (note.date != null) step.set(EN_MEDICAL_NOTE.DATE, note.date);
    if (note.vet?.id != null) step.set(EN_MEDICAL_NOTE.VET_ID, note.vet.id);
    this.setTranslated(step, htmlOf(EN_MEDICAL_NOTE), note.html, true);
    step.set(EN_MEDICAL_NOTE.ATTACHMENT_IDS, JSON.stringify(note.attachmentIds ?? []));
    return (await this.execute(() => step)) > 0;
  }

  async update(newBean: MedicalNote, oldBean?: MedicalNote | null, projection?: MedicalNote | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of MedicalNote');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_MEDICAL_NOTE).set(EN_MEDICAL_NOTE.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (n) => n.pet?.id)) {
      step.set(EN_MEDICAL_NOTE.PET_ID, newBean.pet?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (n) => n.date)) {
      step.set(EN_MEDICAL_NOTE.DATE, newBean.date ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (n) => n.vet?.id)) {
      step.set(EN_MEDICAL_NOTE.VET_ID, newBean.vet?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (n) => n.html)) {
      this.setTranslated(step, htmlOf(EN_MEDICAL_NOTE), newBean.html, false);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (n) => n.attachmentIds)) {
      step.set(EN_MEDICAL_NOTE.ATTACHMENT_IDS, JSON.stringify(newBean.attachmentIds ?? []));
      hasChanges = true;
    }
    if (!hasChanges) return false;
    return (await this.execute(() => step.where(EN_MEDICAL_NOTE.ID.eq(id)))) > 0;
  }

  async delete(criteria: MedicalNoteCriteria): Promise<number> {
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of MedicalNote without any criterion');
    return this.execute(() => deleteFrom(EN_MEDICAL_NOTE).where(MedicalNoteRepositoryImpl.conditions(EN_MEDICAL_NOTE, criteria)));
  }
}

/** The medical notes' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnMedicalNote) {}

  apply(criteria: MedicalNoteCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.noteId()),
      CriterionTranslator.translate(this.t.PET_ID, criteria.petId()),
      CriterionTranslator.translate(this.t.VET_ID, criteria.vetId()),
      CriterionTranslator.translate(this.t.DATE, criteria.date()),
      CriterionTranslator.anyOf(criteria.anyOf() as MedicalNoteCriteria[], (group) => this.apply(group)),
    ]);
  }
}
