/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The records of the uploaded files in memory (the contents are in the journal's blobs).
 */
import { FileRecord, FileRecordCriteria, FileRecordRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import type { StoredRow } from '../tables';
import { UserRepositoryImpl } from '../user/user_repository_impl';

type FileRow = StoredRow<'files'>;
const changed = Repository.changed;

export class FileRecordRepositoryImpl extends MemoryRepositoryBase<FileRecord, FileRecordCriteria, number> implements FileRecordRepository {
  static readonly QUERY: MemoryQuery<FileRecord, FileRow> = new MemoryQueryBuilder<FileRecord, FileRow>()
    .setBeanFactory(() => new FileRecord())
    .setTable(MemoryScope.source((db) => db.tables.files))
    .setOrdering((criteria) => FileRecordRepositoryImpl.orderingOf(criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => r.name,
    )
    .addStr(
      'type',
      (b) => b.type,
      (b, v) => (b.type = v),
      (r) => r.type,
    )
    .addI32(
      'size',
      (b) => b.size,
      (b, v) => (b.size = v),
      (r) => r.size,
    )
    .addStr(
      'createdAt',
      (b) => b.createdAt,
      (b, v) => (b.createdAt = v),
      (r) => r.createdAt,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'user',
        (b) => b.user,
        (b, v) => (b.user = v),
        UserRepositoryImpl.QUERY,
        { parent: (r) => r.userId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.userId),
      );
    })
    .lazy((qb) => FileRecordRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(_criteria: unknown): SortKey<FileRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<FileRecord, FileRow>): void {
    qb.addCriterion('fileId', (r) => r.id).addCriterion('userId', (r) => r.userId);
  }

  // :: FileRecordRepository

  newProjection(): FileRecord {
    return FileRecordRepository.newProjection();
  }

  fetchById(id: number, projection?: FileRecord | null): Promise<FileRecord | null> {
    return FileRecordRepository.fetchById(this, id, projection);
  }

  async count(criteria: FileRecordCriteria): Promise<number> {
    return this.inScope(() => FileRecordRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: FileRecordCriteria, offset = 0, limit = 0): Promise<FileRecord[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => FileRecordRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  async insert(file: FileRecord): Promise<boolean> {
    const table = this.db.tables.files;
    file.id ??= table.nextId();
    table.insert({
      id: file.id,
      name: file.name ?? '',
      type: file.type ?? '',
      size: file.size ?? 0,
      createdAt: file.createdAt ?? '',
      userId: file.user?.id ?? null,
    });
    return true;
  }

  async update(newBean: FileRecord, oldBean?: FileRecord | null, projection?: FileRecord | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of FileRecord');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const changes: Partial<FileRow> = {};
    if (changed(newBean, oldBean, projection, (f) => f.name)) changes.name = newBean.name ?? '';
    if (changed(newBean, oldBean, projection, (f) => f.type)) changes.type = newBean.type ?? '';
    if (changed(newBean, oldBean, projection, (f) => f.size)) changes.size = newBean.size ?? 0;
    if (changed(newBean, oldBean, projection, (f) => f.createdAt)) changes.createdAt = newBean.createdAt ?? '';
    if (changed(newBean, oldBean, projection, (f) => f.user?.id)) changes.userId = newBean.user?.id ?? null;
    if (Object.keys(changes).length === 0) return false;
    return this.db.tables.files.patch(id, changes);
  }

  async delete(criteria: FileRecordCriteria): Promise<number> {
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of FileRecord without any criterion');
    const rows = this.inScope(() => FileRecordRepositoryImpl.QUERY.rows(criteria));
    for (const row of rows) this.db.tables.files.delete(row.id);
    return rows.length;
  }
}
