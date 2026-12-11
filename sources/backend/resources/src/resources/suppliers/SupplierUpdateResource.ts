/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /suppliers/:id` on the server: absent fields stay as they are.
 */
import { SupplierUpdate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { supplierBeanOf, supplierRecordProjection } from '../shared-data';
import { findSupplier, readSupplier, supplierRow } from './supplier_mapping';

export class SupplierUpdateResource extends SupplierUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SupplierUpdate.Outcome> {
    const current = await findSupplier(this.deps, pathId(this.pathParams['id']));
    const fields = await readSupplier(this.deps, objectBody(this.body), current);
    await this.deps.repo.suppliers.update(supplierBeanOf({ ...current, ...fields }), supplierBeanOf(current), supplierRecordProjection());
    return this.outcome({ supplier: await supplierRow(this.deps, current.id) });
  }
}
