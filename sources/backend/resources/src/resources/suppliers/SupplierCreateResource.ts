/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /suppliers` on the server. 201 with the supplier row.
 */
import { SupplierCreate } from 'petshop-shared-api';
import { objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { supplierBeanOf } from '../shared-data';
import { readSupplier, supplierRow } from './supplier_mapping';

export class SupplierCreateResource extends SupplierCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SupplierCreate.Outcome> {
    const fields = await readSupplier(this.deps, objectBody(this.body));
    const supplier = supplierBeanOf(fields);
    await this.deps.repo.suppliers.insert(supplier);
    return this.outcome({ supplier: await supplierRow(this.deps, supplier.id!) }, 201);
  }
}
