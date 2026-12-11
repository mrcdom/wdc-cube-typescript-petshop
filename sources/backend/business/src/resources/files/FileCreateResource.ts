/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /files` on the server: the body arrives as `FormData` (worker and Nest) and the files in the `file`
 * field are stored. 201 with the records and their signed addresses.
 */
import { FileCreate } from 'petshop-shared-api';
import { type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { storeUploads } from './uploads';

export class FileCreateResource extends FileCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<FileCreate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const files = await storeUploads(caller, this.files);
    return this.outcome({ files: files.map((file) => this.deps.server.fileUrls.withUrl(file)) }, 201);
  }
}
