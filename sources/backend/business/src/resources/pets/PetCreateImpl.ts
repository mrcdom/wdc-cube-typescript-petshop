/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets` on the server: validates the fields (customer, species, breed, parents) and registers. 201.
 */
import { PetCreate } from 'petshop-shared-api';
import { petBeanOf, petRow } from '../shared-data';
import { readPet } from './pet_mapping';
import { received } from '../../validate';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class PetCreateImpl extends ApiImpl<PetCreate> {
  constructor() {
    super(PetCreate);
  }

  async execute(action: PetCreate, session: ServerSession): Promise<PetCreate.Outcome> {
    const caller = { repo: session.repo };
    const pet = petBeanOf(await readPet(caller, received(action.fields)));
    await caller.repo.pets.insert(pet);
    return action.outcome({ pet: (await petRow(caller.repo, pet.id!, session.server.fileUrls))! }, 201);
  }
}
