/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets` on the server: validates the fields (customer, species, breed, parents) and registers. 201.
 */
import { PetCreate } from 'petshop-shared-api';
import { objectBody, type ResourceDeps } from '../../rest/resource';
import { petRow } from '../shared-data';
import { readPet } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class PetCreateResource extends PetCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PetCreate.Outcome> {
    const caller = { data: this.deps.data };
    const fields = await readPet(caller, objectBody(this.body));
    return this.outcome({ pet: await petRow(caller.data, await caller.data.pets.create(fields)) }, 201);
  }
}
