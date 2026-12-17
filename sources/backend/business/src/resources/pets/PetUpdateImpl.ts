/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /pets/:id` on the server: the pet (404), the body (400) and the present fields (422). Writes the record's
 * fields that changed (the weighings and photos rewritten only when they did).
 */
import { PetUpdate } from 'petshop-shared-api';
import { petBeanOf, petOf, petRecordProjection, petRow } from '../shared-data';
import { findPet, readPet } from './pet_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class PetUpdateImpl extends ApiImpl<PetUpdate> {
  constructor() {
    super(PetUpdate);
  }

  async execute(action: PetUpdate, session: ServerSession): Promise<PetUpdate.Outcome> {
    const caller = { repo: session.repo };
    const current = await findPet(caller, action.id);
    const record = petOf(current);
    const fields = await readPet(caller, action.fields, record);
    await caller.repo.pets.update(petBeanOf({ ...record, ...fields }), current, petRecordProjection());
    return action.outcome({ pet: (await petRow(caller.repo, record.id, session.server.fileUrls))! });
  }
}
