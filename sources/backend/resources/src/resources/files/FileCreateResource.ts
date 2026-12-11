/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /files` on the server: the body arrives as `FormData` (worker and Nest) and the files in the `file`
 * field are stored. 201 with the records.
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
