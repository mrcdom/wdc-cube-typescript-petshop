/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cash-registers/:id` on the server.
 */
import { CashRegisterGet } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { cashRow, findRegister } from './cash_mapping';

export class CashRegisterGetResource extends CashRegisterGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<CashRegisterGet.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    return this.outcome({ register: await cashRow(caller, await findRegister(caller, pathId(this.pathParams['id']))) });
  }
}
