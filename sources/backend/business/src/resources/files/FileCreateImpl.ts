/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /files` on the server: the body arrives as `FormData` (worker and Nest) and the files in the `file`
 * field are stored. 201 with the records and their signed addresses.
 */
import { FileCreate } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { storeUploads } from './uploads';

export class FileCreateImpl extends ApiImpl<FileCreate> {
  constructor() {
    super(FileCreate);
  }

  async execute(action: FileCreate, session: ServerSession): Promise<FileCreate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const files = await storeUploads(caller, action.files);
    return action.outcome({ files: files.map((file) => session.server.fileUrls.withUrl(file)) }, 201);
  }
}
