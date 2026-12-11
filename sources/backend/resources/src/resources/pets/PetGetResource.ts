/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id` on the server: the pet row (one query: the row projection).
 */
import { PetErrors, PetGet } from 'petshop-shared-api';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import { petRow } from '../shared-data';
import type { ServerSession } from '../../rest/server-session';

export class PetGetResource extends PetGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PetGet.Outcome> {
    const pet = await petRow(this.deps.repo, pathId(this.pathParams['id']));
    if (!pet) throw fail(PetErrors.NotFound, 'notFound.pet');
    return this.outcome({ pet });
  }
}
