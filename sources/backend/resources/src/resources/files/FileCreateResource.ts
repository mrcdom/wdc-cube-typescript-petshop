/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /arquivos` no servidor: o corpo chega como `FormData` (worker e Nest) e os arquivos do campo `file` são
 * guardados. 201 com os registros.
 */
import { FileCreate } from 'petshop-shared-api';
import { formBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { storeUploads } from './uploads';

export class FileCreateResource extends FileCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<FileCreate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    return this.outcome({ files: await storeUploads(caller, formBody(this.body)) }, 201);
  }
}
