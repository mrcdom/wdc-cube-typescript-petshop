/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers/:id` on the server.
 */
import { SupplierGet } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findSupplier, supplierRow } from './supplier_mapping';

export class SupplierGetResource extends SupplierGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SupplierGet.Outcome> {
    return this.outcome({ supplier: await supplierRow(this.deps, await findSupplier(this.deps, pathId(this.pathParams['id']))) });
  }
}
