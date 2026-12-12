/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { FileRecord } from './file_record';
import { FileRecordCriteria } from './file_record_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The FileRecord repository: the framework's `Repository` over the `FileRecord` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - The record of an uploaded file; the content lives in the `FileStore`. `delete` requires a criterion.
 */
export interface FileRecordRepository extends Repository<FileRecord, FileRecordCriteria, number> {}

/** The defaults of `FileRecordRepository` (the Java interface's default methods): the implementations delegate to them. */
export const FileRecordRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): FileRecord {
    return { id: PV.i64, name: PV.str, type: PV.str, size: PV.i32, createdAt: PV.str, user: { id: PV.i64 } };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: FileRecordRepository, id: number | null | undefined, projection?: FileRecord | null): Promise<FileRecord | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new FileRecordCriteria().fileId().eq(id), projection);
  },
} as const;
