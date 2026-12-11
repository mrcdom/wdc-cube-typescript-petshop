/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Storing uploaded files, the common rule of the `files` subject (also used by the pet photos): the record goes to
 * the `fileRecords` repository, the content to the backend's `FileStore` (in the worker, the journal's blobs in
 * IndexedDB).
 */
import { Translator } from '../../i18n/i18n';
import { FileErrors } from 'petshop-shared-api';
import { FileRecord, type StoredFile } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import type { Caller } from '../../rest/params';

/** Maximum file size (5 MB). */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Types accepted by default. */
export const ALLOWED_TYPES = /^(image\/(png|jpeg|gif|webp|svg\+xml)|application\/pdf|text\/csv|text\/plain)$/;

/** Stores the files from the form's `field` field; `accept` restricts the type. */
export async function storeUploads(caller: Caller, form: FormData, field = 'file', accept: RegExp = ALLOWED_TYPES): Promise<StoredFile[]> {
  const files = form.getAll(field).filter((v): v is File => typeof v !== 'string');
  if (!files.length) throw fail(FileErrors.NoFile, 'files.noFile', { field });
  const records: StoredFile[] = [];
  for (const file of files) {
    const type = file.type || 'application/octet-stream';
    if (!accept.test(type)) throw fail(FileErrors.BadType, 'files.type', { type });
    if (file.size > MAX_FILE_BYTES) throw fail(FileErrors.TooLarge, 'files.size', { name: file.name });
    const record: FileRecord = {
      name: file.name || Translator.of(caller.repo.context.locale).t('fallback.unnamedFile'),
      type,
      size: file.size,
      createdAt: caller.repo.context.now(),
      user: { id: caller.user.id },
    };
    await caller.repo.fileRecords.insert(record);
    await caller.repo.files.put({ id: record.id!, type, data: await file.arrayBuffer() });
    records.push(fileOf(record));
  }
  return records;
}

/** The API's record of an uploaded file. */
export function fileOf(file: FileRecord): StoredFile {
  return { id: file.id!, name: file.name ?? '', type: file.type ?? '', size: file.size ?? 0, createdAt: file.createdAt ?? '', userId: file.user?.id ?? null };
}
