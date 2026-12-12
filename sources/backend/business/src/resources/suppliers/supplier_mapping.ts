/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads and mappings of the `suppliers` subject: the supplier row (one query, with the counts of products and
 * open purchase orders), finding the supplier (404), reading the supplier fields and the order items (422/409).
 */
import { SupplierErrors, type PurchaseOrder, type Supplier, type SupplierRow } from 'petshop-shared-api';
import { fetchAll, SupplierCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import type { Caller } from '../../rest/params';
import { isValidCnpj, onlyDigits } from 'petshop-backend-domain/util/text';
import { int, objects, str } from '../../validate';
import { fail } from '../../rest/resource';
import { supplierOf, supplierRecordProjection, supplierRowById } from '../shared-data';

const PV = ProjectionValues.INSTANCE;

type Repo = Pick<Caller, 'repo'>;

/** The supplier row: with the count of products and open purchase orders; otherwise, 404. */
export async function supplierRow(caller: Repo, id: number): Promise<SupplierRow> {
  const row = await supplierRowById(caller.repo, id);
  if (!row) throw fail(SupplierErrors.NotFound, 'notFound.supplier');
  return row;
}

/** The supplier; otherwise, 404. */
export async function findSupplier(caller: Repo, id: number): Promise<Supplier> {
  // prettier-ignore
  const supplier = await caller.repo.suppliers.fetchById(id, supplierRecordProjection());
  if (!supplier) throw fail(SupplierErrors.NotFound, 'notFound.supplier');
  return supplierOf(supplier);
}

/** Reads the supplier fields; with `current`, absent ones stay as they are. Valid and unique CNPJ. */
export async function readSupplier(caller: Repo, body: Record<string, unknown>, current?: Supplier): Promise<Omit<Supplier, 'id'>> {
  const partial = current !== undefined;
  let cnpj = current?.cnpj ?? '';
  if (body['cnpj'] !== undefined || !partial) {
    cnpj = onlyDigits(str(body, 'cnpj', { label: 'cnpj' }));
    if (!isValidCnpj(cnpj)) throw fail(SupplierErrors.CnpjInvalid, 'catalog.cnpjInvalid');
    // prettier-ignore
    const same = await fetchAll(caller.repo.suppliers, new SupplierCriteria()
      .cnpj().eq(cnpj)
      .withProjection({ id: PV.i64 }));
    if (same.some((s) => s.id !== current?.id)) throw fail(SupplierErrors.CnpjTaken, 'catalog.cnpjTaken');
  }
  const contacts =
    body['contacts'] === undefined && partial
      ? current.contacts
      : objects(body, 'contacts', { label: 'contacts', required: false }).map((c) => ({
          name: str(c, 'name', { label: 'contactName', max: 60 }),
          phone: onlyDigits(str(c, 'phone', { label: 'phone', required: false }) ?? ''),
          email: str(c, 'email', { label: 'email', required: false, max: 120 }) ?? '',
        }));
  return {
    name: str(body, 'name', { label: 'name', max: 80, required: !partial }) ?? current!.name,
    cnpj,
    contacts,
    leadDays: int(body, 'leadDays', { label: 'leadTime', min: 0, max: 120, required: !partial }) ?? current!.leadDays,
  };
}

/** The order items: existing products of the supplier; without a cost, the product's. */
export async function readOrderItems(caller: Repo, body: Record<string, unknown>, supplierId: number): Promise<PurchaseOrder['items']> {
  const items: PurchaseOrder['items'] = [];
  for (const o of objects(body, 'items', { label: 'items' })) {
    const PV = ProjectionValues.INSTANCE;
    // prettier-ignore
    const product = await caller.repo.products.fetchById(int(o, 'productId', { label: 'product' }), {
      id:       PV.i64,
      name:     PV.str,
      cost:     PV.i32,
      supplier: { id: PV.i64 },
    });

    if (!product) throw fail(SupplierErrors.ProductMissing, 'catalog.productMissing');
    if (product.supplier?.id !== supplierId) throw fail(SupplierErrors.ProductNotOfSupplier, 'catalog.productNotOfSupplier', { name: product.name ?? '' });
    items.push({
      productId: product.id!,
      quantity: int(o, 'quantity', { label: 'quantity', min: 1, max: 100_000 }),
      cost: int(o, 'cost', { label: 'cost', min: 0, required: false }) ?? product.cost ?? 0,
    });
  }
  return items;
}
