/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The medical notes over SQL: translatable HTML; the attachments are a JSON value.
 */
import { MedicalNote, MedicalNoteCriteria, MedicalNoteOrderBy, MedicalNoteRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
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
  type QueryContext,
} from 'wdc-persistence-sql';
import { CORRELATED_JSON_DIALECT } from '../base/correlated_json_dialect';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { EN_MEDICAL_NOTE, SQ_MEDICAL_NOTE, type EnMedicalNote } from './en_medical_note';

const changed = Repository.changed;
const { isoMinute, translated } = SqlRepositoryBase;
const htmlOf = (t: EnMedicalNote): TranslatedColumns => [t.HTML, t.HTML_PT, t.HTML_IT];

export class MedicalNoteRepositoryImpl extends SqlRepositoryBase<MedicalNote, MedicalNoteCriteria, number> implements MedicalNoteRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<MedicalNote, EnMedicalNote> = new JsonQueryBuilder<MedicalNote, EnMedicalNote>()
    .setAlias('mn')
    .setBeanFactory(() => new MedicalNote())
    .setTableFactory((alias) => EN_MEDICAL_NOTE.as(alias))
    .setDialect(CORRELATED_JSON_DIALECT)
    .setOrdering((t, criteria, ctx) => MedicalNoteRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',            (t) => t.ID)
    .addStr('date',          (t) => isoMinute(t.DATE))
    .addStr('html',          (t, ctx) => translated(htmlOf(t), ctx))
    .addJson('attachmentIds', (t) => t.ATTACHMENT_IDS)
    .lazy((qb) => qb
      .addBeanField('pet', PetRepositoryImpl,  (cq) => cq.child.ID.eq(cq.parent.PET_ID), (k) => k.addI64('id', (t) => t.PET_ID))
      .addBeanField('vet', UserRepositoryImpl, (cq) => cq.child.ID.eq(cq.parent.VET_ID), (k) => k.addI64('id', (t) => t.VET_ID)))
    .build();

  /** `MOST_RECENT_FIRST`: by date, most recent first; none: by key. Ties by key. */
  static orderingOf(t: EnMedicalNote, criteria: unknown, _ctx?: QueryContext): SortField[] {
    if (criteria instanceof MedicalNoteCriteria && criteria.orderBy === MedicalNoteOrderBy.MOST_RECENT_FIRST) return [t.DATE.desc(), t.ID.asc()];
    if (criteria instanceof MedicalNoteCriteria && criteria.orderBy) throw new InvalidRequestException(`medical notes: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of notes: a pet's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnMedicalNote>): Condition {
    return cq.criteria instanceof MedicalNoteCriteria ? MedicalNoteRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnMedicalNote, criteria: MedicalNoteCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: MedicalNoteRepository

  newProjection(): MedicalNote {
    return MedicalNoteRepository.newProjection();
  }

  fetchById(id: number, projection?: MedicalNote | null): Promise<MedicalNote | null> {
    return MedicalNoteRepository.fetchById(this, id, projection);
  }

  count(criteria: MedicalNoteCriteria): Promise<number> {
    return this.countWhere(
      MedicalNoteRepositoryImpl.QUERY,
      (t, ctx) => MedicalNoteRepositoryImpl.conditions(t, criteria, ctx),
      undefined,
      criteria?.projection,
    );
  }

  fetch(criteria: MedicalNoteCriteria, offset = 0, limit = 0): Promise<MedicalNote[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      MedicalNoteRepositoryImpl.QUERY,
      projection,
      (t, ctx) => MedicalNoteRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => MedicalNoteRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  async insert(note: MedicalNote): Promise<boolean> {
    note.id ??= await nextval(this.executor, SQ_MEDICAL_NOTE);
    const step = insertInto(EN_MEDICAL_NOTE).set(EN_MEDICAL_NOTE.ID, note.id);
    if (note.pet?.id != null) step.set(EN_MEDICAL_NOTE.PET_ID, note.pet.id);
    if (note.date != null) step.set(EN_MEDICAL_NOTE.DATE, note.date);
    if (note.vet?.id != null) step.set(EN_MEDICAL_NOTE.VET_ID, note.vet.id);
    this.setTranslated(step, htmlOf(EN_MEDICAL_NOTE), note.html, true);
    step.set(EN_MEDICAL_NOTE.ATTACHMENT_IDS, JSON.stringify(note.attachmentIds ?? []));
    return (await this.execute(step)) > 0;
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
    return (await this.execute(step.where(EN_MEDICAL_NOTE.ID.eq(id)))) > 0;
  }

  async delete(criteria: MedicalNoteCriteria): Promise<number> {
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of MedicalNote without any criterion');
    return this.execute(deleteFrom(EN_MEDICAL_NOTE).where(MedicalNoteRepositoryImpl.conditions(EN_MEDICAL_NOTE, criteria, this.queryContext())));
  }
}

/** The medical notes' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnMedicalNote,
    readonly ctx: QueryContext,
  ) {}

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
