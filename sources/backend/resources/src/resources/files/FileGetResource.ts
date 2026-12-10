/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /arquivos/:id` no servidor: o conteúdo como `RestBinary` (o `encode` da ação põe os cabeçalhos de exibição).
 */
import { FileGet } from 'petshop-shared-api';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';

export class FileGetResource extends FileGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<FileGet.Outcome> {
    const { data } = this.deps;
    const id = pathId(this.pathParams['id']);
    const record = await data.fileRecords.fetchById(id);
    const blob = record && (await data.files.get(id));
    if (!record || !blob) throw fail(FileGet.Errors.NotFound, 'notFound.file');
    return this.outcome({ content: { bytes: new Uint8Array(blob.data), contentType: record.type }, name: record.name });
  }
}
