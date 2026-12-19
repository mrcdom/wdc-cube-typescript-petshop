/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The uploaded files' contents over SQL: `file_contents` (`bytea`), one row per file, written again on a second put.
 */
import type { FileStore, StoredBlob } from 'petshop-backend-domain';
import { insertInto, select, type SqlExecutor } from 'wdc-persistence-sql';
import { EN_FILE_CONTENT } from '../file_record/en_file_content';

/** File contents: `file_contents` (`bytea`), over `executor`. */
export function sqlFileStore(executor: SqlExecutor): FileStore {
  return {
    put: async (blob: StoredBlob): Promise<void> => {
      const c = EN_FILE_CONTENT;
      // prettier-ignore
      await insertInto(c)
        .set(c.ID,   blob.id)
        .set(c.TYPE, blob.type)
        .set(c.DATA, new Uint8Array(blob.data))
        .onConflict(c.ID)
        .doUpdate((row, excluded) => row.set(c.TYPE, excluded(c.TYPE)).set(c.DATA, excluded(c.DATA)))
        .execute(executor);
    },
    get: async (id: number): Promise<StoredBlob | undefined> => {
      const c = EN_FILE_CONTENT;
      const row = await select(c.TYPE, c.DATA).from(c).where(c.ID.eq(id)).fetchOne(executor);
      if (!row) return undefined;
      const bytes = row['data'] as Uint8Array;
      return { id, type: String(row['type']), data: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer };
    },
  };
}
