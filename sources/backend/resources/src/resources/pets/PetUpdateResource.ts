/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /pets/:id` on the server: the pet (404), the body (400) and the present fields (422).
 */
import { PetUpdate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import { petRow } from '../shared-data';
import { findPet, readPet } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class PetUpdateResource extends PetUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PetUpdate.Outcome> {
    const caller = { data: this.deps.data };
    const current = await findPet(caller, pathId(this.pathParams['id']));
    const fields = await readPet(caller, objectBody(this.body), current);
    return this.outcome({ pet: await petRow(caller.data, await caller.data.pets.save({ ...current, ...fields })) });
  }
}
