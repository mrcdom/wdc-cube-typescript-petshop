/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /suppliers` on the server. 201 with the supplier row.
 */
import { SupplierCreate } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { supplierBeanOf } from '../shared-data';
import { readSupplier, supplierRow } from './supplier_mapping';

export class SupplierCreateImpl extends ApiImpl<SupplierCreate> {
  constructor() {
    super(SupplierCreate);
  }

  async execute(action: SupplierCreate, session: ServerSession): Promise<SupplierCreate.Outcome> {
    const fields = await readSupplier(session, action.fields);
    const supplier = supplierBeanOf(fields);
    await session.repo.suppliers.insert(supplier);
    return action.outcome({ supplier: await supplierRow(session, supplier.id!) }, 201);
  }
}
