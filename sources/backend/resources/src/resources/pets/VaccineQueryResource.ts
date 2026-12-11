/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/vaccines` on the server: the pet's vaccines, most recent first.
 */
import { VaccineQuery } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import { findPet, vaccinesOf } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class VaccineQueryResource extends VaccineQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<VaccineQuery.Outcome> {
    const caller = { repo: this.deps.repo };
    const pet = await findPet(caller, pathId(this.pathParams['id']));
    return this.outcome({ vaccines: await vaccinesOf(caller, pet.id) });
  }
}
