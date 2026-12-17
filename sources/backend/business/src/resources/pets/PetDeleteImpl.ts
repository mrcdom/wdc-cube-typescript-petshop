/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /pets/:id` on the server: only without visits; vaccines and medical notes go along. 204.
 */
import { PetDelete } from 'petshop-shared-api';
import { VisitCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { fail } from '../../rest/resource';
import { findPet, removePet } from './pet_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class PetDeleteImpl extends ApiImpl<PetDelete> {
  constructor() {
    super(PetDelete);
  }

  async execute(action: PetDelete, session: ServerSession): Promise<PetDelete.Outcome> {
    const caller = { repo: session.repo };
    const pet = await findPet(caller, action.id, { id: ProjectionValues.INSTANCE.i64 });
    // prettier-ignore
    const visits = await caller.repo.visits.count(new VisitCriteria()
      .petId().eq(pet.id!));
    if (visits > 0) throw fail(PetDelete.Errors.InUse, 'customers.petInUse');

    await removePet(caller, pet.id!);
    return action.outcome({}, 204);
  }
}
