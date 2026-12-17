/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/vaccines` on the server: the pet's vaccines, most recent first.
 */
import { VaccineQuery } from 'petshop-shared-api';
import { ProjectionValues } from 'wdc-persistence-domain';
import { findPet, vaccinesOf } from './pet_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class VaccineQueryImpl extends ApiImpl<VaccineQuery> {
  constructor() {
    super(VaccineQuery);
  }

  async execute(action: VaccineQuery, session: ServerSession): Promise<VaccineQuery.Outcome> {
    const caller = { repo: session.repo };
    const pet = await findPet(caller, action.id, { id: ProjectionValues.INSTANCE.i64 });
    return action.outcome({ vaccines: await vaccinesOf(caller, pet.id!) });
  }
}
