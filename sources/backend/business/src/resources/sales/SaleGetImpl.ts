/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/:id` on the server.
 */
import { SaleGet } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { findSale, saleDetail } from './sale_mapping';

export class SaleGetImpl extends ApiImpl<SaleGet> {
  constructor() {
    super(SaleGet);
  }

  async execute(action: SaleGet, session: ServerSession): Promise<SaleGet.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    return action.outcome({ sale: await saleDetail(caller, await findSale(caller, action.id)) });
  }
}
