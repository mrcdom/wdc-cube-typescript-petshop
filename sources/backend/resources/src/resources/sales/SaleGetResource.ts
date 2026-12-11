/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/:id` on the server.
 */
import { SaleGet } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findSale, saleDetail } from './sale_mapping';

export class SaleGetResource extends SaleGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SaleGet.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    return this.outcome({ sale: await saleDetail(caller, await findSale(caller, pathId(this.pathParams['id']))) });
  }
}
