/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /files/:id` on the server: the content as a `RestBinary` (the action's `encode` sets the display headers).
 */
import { FileGet } from 'petshop-shared-api';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

export class FileGetResource extends FileGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<FileGet.Outcome> {
    const { repo } = this.deps;
    const id = pathId(this.pathParams['id']);
    // prettier-ignore
    const record = await repo.fileRecords.fetchById(id, { id: PV.i64, name: PV.str, type: PV.str });

    const blob = record && (await repo.files.get(id));
    if (!record || !blob) throw fail(FileGet.Errors.NotFound, 'notFound.file');
    return this.outcome({ content: { bytes: new Uint8Array(blob.data), contentType: record.type! }, name: record.name! });
  }
}
