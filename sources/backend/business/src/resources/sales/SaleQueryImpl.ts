/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales` on the server: the query page, with the sum of the paid ones.
 */
import { SaleQuery } from 'petshop-shared-api';
import { listPage } from '../../rest/params';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { filteredSales, SALE_SORT } from './sale_mapping';

export class SaleQueryImpl extends ApiImpl<SaleQuery> {
  constructor() {
    super(SaleQuery);
  }

  async execute(action: SaleQuery, session: ServerSession): Promise<SaleQuery.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const { rows, sum } = await filteredSales(caller, action);
    return action.outcome({ page: { ...listPage(action, rows, SALE_SORT, [{ field: 'at', desc: true }]), sum } });
  }
}
