/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The records of the uploaded files over SQL (the contents are in `file_contents`, see `PersistenceBackend.files`).
 */
import { FileRecord, FileRecordCriteria, FileRecordRepository } from 'petshop-backend-domain';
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
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { EN_FILE_RECORD, SQ_FILE_RECORD, type EnFileRecord } from './en_file_record';

const changed = Repository.changed;
const { isoMinute } = SqlRepositoryBase;

export class FileRecordRepositoryImpl extends SqlRepositoryBase<FileRecord, FileRecordCriteria, number> implements FileRecordRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<FileRecord, EnFileRecord> = new JsonQueryBuilder<FileRecord, EnFileRecord>()
    .setAlias('f')
    .setBeanFactory(() => new FileRecord())
    .setTableFactory((alias) => EN_FILE_RECORD.as(alias))
    .setDialect(CORRELATED_JSON_DIALECT)
    .setOrdering((t, criteria, ctx) => FileRecordRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',        (t) => t.ID)
    .addStr('name',      (t) => t.NAME)
    .addStr('type',      (t) => t.TYPE)
    .addI32('size',      (t) => t.SIZE)
    .addStr('createdAt', (t) => isoMinute(t.CREATED_AT))
    .lazy((qb) => qb
      .addBeanField('user', UserRepositoryImpl, (cq) => cq.child.ID.eq(cq.parent.USER_ID), (k) => k.addI64('id', (t) => t.USER_ID)))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnFileRecord, _criteria: unknown, _ctx?: QueryContext): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of files)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnFileRecord>): Condition {
    return cq.criteria instanceof FileRecordCriteria ? FileRecordRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnFileRecord, criteria: FileRecordCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: FileRecordRepository

  newProjection(): FileRecord {
    return FileRecordRepository.newProjection();
  }

  fetchById(id: number, projection?: FileRecord | null): Promise<FileRecord | null> {
    return FileRecordRepository.fetchById(this, id, projection);
  }

  count(criteria: FileRecordCriteria): Promise<number> {
    return this.countWhere(FileRecordRepositoryImpl.QUERY, (t, ctx) => FileRecordRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: FileRecordCriteria, offset = 0, limit = 0): Promise<FileRecord[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      FileRecordRepositoryImpl.QUERY,
      projection,
      (t, ctx) => FileRecordRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => FileRecordRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  async insert(file: FileRecord): Promise<boolean> {
    file.id ??= await nextval(this.executor, SQ_FILE_RECORD);
    const step = insertInto(EN_FILE_RECORD).set(EN_FILE_RECORD.ID, file.id);
    if (file.name != null) step.set(EN_FILE_RECORD.NAME, file.name);
    if (file.type != null) step.set(EN_FILE_RECORD.TYPE, file.type);
    if (file.size != null) step.set(EN_FILE_RECORD.SIZE, file.size);
    if (file.createdAt != null) step.set(EN_FILE_RECORD.CREATED_AT, file.createdAt);
    if (file.user?.id != null) step.set(EN_FILE_RECORD.USER_ID, file.user.id);
    return (await this.execute(step)) > 0;
  }

  async update(newBean: FileRecord, oldBean?: FileRecord | null, projection?: FileRecord | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of FileRecord');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_FILE_RECORD).set(EN_FILE_RECORD.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (f) => f.name)) {
      step.set(EN_FILE_RECORD.NAME, newBean.name ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (f) => f.type)) {
      step.set(EN_FILE_RECORD.TYPE, newBean.type ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (f) => f.size)) {
      step.set(EN_FILE_RECORD.SIZE, newBean.size ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (f) => f.createdAt)) {
      step.set(EN_FILE_RECORD.CREATED_AT, newBean.createdAt ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (f) => f.user?.id)) {
      step.set(EN_FILE_RECORD.USER_ID, newBean.user?.id ?? null);
      hasChanges = true;
    }
    if (!hasChanges) return false;
    return (await this.execute(step.where(EN_FILE_RECORD.ID.eq(id)))) > 0;
  }

  async delete(criteria: FileRecordCriteria): Promise<number> {
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of FileRecord without any criterion');
    return this.execute(deleteFrom(EN_FILE_RECORD).where(FileRecordRepositoryImpl.conditions(EN_FILE_RECORD, criteria, this.queryContext())));
  }
}

/** The files' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnFileRecord,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: FileRecordCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.fileId()),
      CriterionTranslator.translate(this.t.USER_ID, criteria.userId()),
      CriterionTranslator.anyOf(criteria.anyOf() as FileRecordCriteria[], (group) => this.apply(group)),
    ]);
  }
}
