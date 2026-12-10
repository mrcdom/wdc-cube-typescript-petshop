/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Arquivos enviados (fotos, anexos, logos): o registro vai ao repositório `fileRecords`, o conteúdo ao
 * `FileStore` do backend (no worker, os blobs do diário no IndexedDB). `GET /arquivos/:id` é público, como as
 * imagens geradas, porque `<img src>` não leva o token.
 */
import { badRequest, created, notFound } from '../http';
import { idParam, type Ctx, type Route } from '../route';
import type { FileRecord } from '../data/schema';

/** Tamanho máximo de um arquivo (5 MB). */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

const ALLOWED = /^(image\/(png|jpeg|gif|webp|svg\+xml)|application\/pdf|text\/csv|text\/plain)$/;

/** Guarda os arquivos do campo `field` do formulário multipart; `accept` restringe o tipo. */
export async function saveUploads(ctx: Ctx, field = 'file', accept: RegExp = ALLOWED): Promise<FileRecord[]> {
  let form: FormData;
  try {
    form = await ctx.request.formData();
  } catch {
    throw badRequest('files.multipart');
  }
  const files = form.getAll(field).filter((v): v is File => typeof v !== 'string');
  if (!files.length) throw badRequest('files.noFile', { field });
  const records: FileRecord[] = [];
  for (const file of files) {
    const type = file.type || 'application/octet-stream';
    if (!accept.test(type)) throw badRequest('files.type', { type });
    if (file.size > MAX_FILE_BYTES) throw badRequest('files.size', { name: file.name });
    const record = await ctx.data.fileRecords.create({ name: file.name || 'arquivo', type, size: file.size, createdAt: ctx.data.context.now(), userId: ctx.user.id });
    await ctx.data.files.put({ id: record.id, type, data: await file.arrayBuffer() });
    records.push(record);
  }
  return records;
}

export const fileRoutes: Route[] = [
  { method: 'POST', path: '/arquivos', async run(ctx) { return created(await saveUploads(ctx)); } },
  {
    method: 'GET',
    path: '/arquivos/:id',
    auth: false,
    simulate: false,
    async run(ctx) {
      const id = idParam(ctx);
      const record = await ctx.data.fileRecords.fetchById(id);
      const blob = record && (await ctx.data.files.get(id));
      if (!record || !blob) throw notFound('file');
      const disposition = record.type.startsWith('image/') ? 'inline' : `attachment; filename*=UTF-8''${encodeURIComponent(record.name)}`;
      return new Response(blob.data, {
        headers: {
          'Content-Type': record.type,
          'Content-Disposition': disposition,
          'Cache-Control': 'private, max-age=86400',
          // um SVG enviado não roda script na origem do aplicativo
          'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
        },
      });
    },
  },
];
