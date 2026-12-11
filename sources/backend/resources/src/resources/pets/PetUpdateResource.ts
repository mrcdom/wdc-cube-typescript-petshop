/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /pets/:id` on the server: the pet (404), the body (400) and the present fields (422). Writes the record's
 * fields that changed (the weighings and photos rewritten only when they did).
 */
import { PetUpdate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import { petBeanOf, petOf, petRecordProjection, petRow } from '../shared-data';
import { findPet, readPet } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class PetUpdateResource extends PetUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PetUpdate.Outcome> {
    const caller = { repo: this.deps.repo };
    const current = await findPet(caller, pathId(this.pathParams['id']));
    const record = petOf(current);
    const fields = await readPet(caller, objectBody(this.body), record);
    await caller.repo.pets.update(petBeanOf({ ...record, ...fields }), current, petRecordProjection());
    return this.outcome({ pet: (await petRow(caller.repo, record.id))! });
  }
}
