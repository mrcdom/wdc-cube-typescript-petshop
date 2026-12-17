/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cash-registers/:id` on the server.
 */
import { CashRegisterGet } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { cashRowOf, findRegister } from './cash_mapping';

export class CashRegisterGetImpl extends ApiImpl<CashRegisterGet> {
  constructor() {
    super(CashRegisterGet);
  }

  async execute(action: CashRegisterGet, session: ServerSession): Promise<CashRegisterGet.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    return action.outcome({ register: cashRowOf(await findRegister(caller, action.id)) });
  }
}
