/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets` on the server: validates the fields (customer, species, breed, parents) and registers. 201.
 */
import { PetCreate } from 'petshop-shared-api';
import { type ResourceDeps } from '../../rest/resource';
import { petBeanOf, petRow } from '../shared-data';
import { readPet } from './pet_mapping';
import { received } from '../../validate';
import type { ServerSession } from '../../rest/server-session';

export class PetCreateResource extends PetCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PetCreate.Outcome> {
    const caller = { repo: this.deps.repo };
    const pet = petBeanOf(await readPet(caller, received(this.fields)));
    await caller.repo.pets.insert(pet);
    return this.outcome({ pet: (await petRow(caller.repo, pet.id!, this.deps.server.fileUrls))! }, 201);
  }
}
