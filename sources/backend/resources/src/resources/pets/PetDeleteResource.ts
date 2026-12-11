/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /pets/:id` on the server: only without visits; vaccines and medical notes go along. 204.
 */
import { PetDelete } from 'petshop-shared-api';
import { VisitCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import { findPet, removePet } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class PetDeleteResource extends PetDelete {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PetDelete.Outcome> {
    const caller = { repo: this.deps.repo };
    const pet = await findPet(caller, pathId(this.pathParams['id']), { id: ProjectionValues.INSTANCE.i64 });
    // prettier-ignore
    const visits = await caller.repo.visits.count(new VisitCriteria()
      .petId().eq(pet.id!));
    if (visits > 0) throw fail(PetDelete.Errors.InUse, 'customers.petInUse');

    await removePet(caller, pet.id!);
    return this.outcome({}, 204);
  }
}
