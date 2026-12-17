/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id` on the server: the pet row (one query: the row projection).
 */
import { PetErrors, PetGet } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { petRow } from '../shared-data';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class PetGetImpl extends ApiImpl<PetGet> {
  constructor() {
    super(PetGet);
  }

  async execute(action: PetGet, session: ServerSession): Promise<PetGet.Outcome> {
    const pet = await petRow(session.repo, action.id, session.server.fileUrls);
    if (!pet) throw fail(PetErrors.NotFound, 'notFound.pet');
    return action.outcome({ pet });
  }
}
