/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The records of the uploaded files over SQL (the contents are in `file_contents`, see `SqlBackend.files`).
 */
import { FileRecord, FileRecordCriteria, FileRecordRepository } from 'petshop-backend-domain';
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
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { EN_FILE_RECORD, SQ_FILE_RECORD, type EnFileRecord } from './en_file_record';

const changed = Repository.changed;
const { isoMinute } = SqlRepositoryBase;

export class FileRecordRepositoryImpl extends SqlRepositoryBase<FileRecord, FileRecordCriteria, number> implements FileRecordRepository {
  static readonly QUERY: JsonQuery<FileRecord, EnFileRecord> = new JsonQueryBuilder<FileRecord, EnFileRecord>()
    .setAlias('f')
    .setBeanFactory(() => new FileRecord())
    .setTableFactory((alias) => EN_FILE_RECORD.as(alias))
    .setOrdering((t, criteria) => FileRecordRepositoryImpl.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => t.NAME,
    )
    .addStr(
      'type',
      (b) => b.type,
      (b, v) => (b.type = v),
      (t) => t.TYPE,
    )
    .addI32(
      'size',
      (b) => b.size,
      (b, v) => (b.size = v),
      (t) => t.SIZE,
    )
    .addStr(
      'createdAt',
      (b) => b.createdAt,
      (b, v) => (b.createdAt = v),
      (t) => isoMinute(t.CREATED_AT),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'user',
        (b) => b.user,
        (b, v) => (b.user = v),
        UserRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().USER_ID), UserRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.USER_ID),
      );
    })
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnFileRecord, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of files)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnFileRecord>): Condition {
    return cq.criteria instanceof FileRecordCriteria ? FileRecordRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnFileRecord, criteria: FileRecordCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: FileRecordRepository

  newProjection(): FileRecord {
    return FileRecordRepository.newProjection();
  }

  fetchById(id: number, projection?: FileRecord | null): Promise<FileRecord | null> {
    return FileRecordRepository.fetchById(this, id, projection);
  }

  count(criteria: FileRecordCriteria): Promise<number> {
    return this.countWhere(EN_FILE_RECORD, (t) => FileRecordRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: FileRecordCriteria, offset = 0, limit = 0): Promise<FileRecord[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(FileRecordRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => FileRecordRepositoryImpl.conditions(x, criteria),
        (x) => FileRecordRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(file: FileRecord): Promise<boolean> {
    file.id ??= await nextval(this.executor, SQ_FILE_RECORD);
    const step = insertInto(EN_FILE_RECORD).set(EN_FILE_RECORD.ID, file.id);
    if (file.name != null) step.set(EN_FILE_RECORD.NAME, file.name);
    if (file.type != null) step.set(EN_FILE_RECORD.TYPE, file.type);
    if (file.size != null) step.set(EN_FILE_RECORD.SIZE, file.size);
    if (file.createdAt != null) step.set(EN_FILE_RECORD.CREATED_AT, file.createdAt);
    if (file.user?.id != null) step.set(EN_FILE_RECORD.USER_ID, file.user.id);
    return (await this.execute(() => step)) > 0;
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
    return (await this.execute(() => step.where(EN_FILE_RECORD.ID.eq(id)))) > 0;
  }

  async delete(criteria: FileRecordCriteria): Promise<number> {
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of FileRecord without any criterion');
    return this.execute(() => deleteFrom(EN_FILE_RECORD).where(FileRecordRepositoryImpl.conditions(EN_FILE_RECORD, criteria)));
  }
}

/** The files' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnFileRecord) {}

  apply(criteria: FileRecordCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.fileId()),
      CriterionTranslator.translate(this.t.USER_ID, criteria.userId()),
      CriterionTranslator.anyOf(criteria.anyOf() as FileRecordCriteria[], (group) => this.apply(group)),
    ]);
  }
}
