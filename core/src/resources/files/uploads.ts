/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Guardar arquivos enviados, a regra comum do assunto `files` (também usada pelas fotos do pet): o registro vai ao
 * repositório `fileRecords`, o conteúdo ao `FileStore` do backend (no worker, os blobs do diário no IndexedDB).
 */
import { FileErrors } from 'petshop-api';
import type { FileRecord } from '../../data/schema';
import { fail } from '../../rest/resource';
import type { Caller, Ctx } from '../../route';

/** Tamanho máximo de um arquivo (5 MB). */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Tipos aceitos por padrão. */
export const ALLOWED_TYPES = /^(image\/(png|jpeg|gif|webp|svg\+xml)|application\/pdf|text\/csv|text\/plain)$/;

/** Guarda os arquivos do campo `field` do formulário; `accept` restringe o tipo. */
export async function storeUploads(caller: Caller, form: FormData, field = 'file', accept: RegExp = ALLOWED_TYPES): Promise<FileRecord[]> {
  const files = form.getAll(field).filter((v): v is File => typeof v !== 'string');
  if (!files.length) throw fail(FileErrors.NoFile, 'files.noFile', { field });
  const records: FileRecord[] = [];
  for (const file of files) {
    const type = file.type || 'application/octet-stream';
    if (!accept.test(type)) throw fail(FileErrors.BadType, 'files.type', { type });
    if (file.size > MAX_FILE_BYTES) throw fail(FileErrors.TooLarge, 'files.size', { name: file.name });
    const record = await caller.data.fileRecords.create({ name: file.name || 'arquivo', type, size: file.size, createdAt: caller.data.context.now(), userId: caller.user.id });
    await caller.data.files.put({ id: record.id, type, data: await file.arrayBuffer() });
    records.push(record);
  }
  return records;
}

/** Para as rotas `{ run(ctx) }` ainda não convertidas (fotos do pet): lê o formulário do pedido e guarda. */
export async function saveUploads(ctx: Ctx, field = 'file', accept: RegExp = ALLOWED_TYPES): Promise<FileRecord[]> {
  let form: FormData;
  try {
    form = await ctx.request.formData();
  } catch {
    throw fail(FileErrors.NotMultipart, 'files.multipart');
  }
  return storeUploads(ctx, form, field, accept);
}
