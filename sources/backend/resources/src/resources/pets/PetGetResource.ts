/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id` on the server: a linha do pet.
 */
import { PetGet } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import { petRow } from '../shared-data';
import { findPet } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class PetGetResource extends PetGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PetGet.Outcome> {
    const caller = { data: this.deps.data };
    return this.outcome({ pet: await petRow(caller.data, await findPet(caller, pathId(this.pathParams['id']))) });
  }
}
