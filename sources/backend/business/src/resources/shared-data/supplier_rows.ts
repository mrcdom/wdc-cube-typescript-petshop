/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The supplier as the API sees it: the projections the resources fetch with, and the bean → DTO conversion (the
 * record, `Supplier`, and the list row, `SupplierRow`). The row comes from a single query: the product count and the
 * open order count are fields of the projection (`productCount`, `openOrderCount`), not counts joined here.
 */
import type { Supplier as SupplierDto, SupplierRow } from 'petshop-shared-api';
import { fetchAll, Supplier, SupplierCriteria, type PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

/** The record's fields (with the contacts): what the API's `Supplier` has. */
// prettier-ignore
export function supplierRecordProjection(): Supplier {
  return {
    id:       PV.i64,
    name:     PV.str,
    cnpj:     PV.str,
    contacts: PV.singletonList({ name: PV.str, phone: PV.str, email: PV.str }),
    leadDays: PV.i32,
  };
};

/** The list row: the record plus the product count and the open order count. */
// prettier-ignore
export function supplierRowProjection(): Supplier {
  return {
    ...supplierRecordProjection(),
    productCount:   PV.i32,
    openOrderCount: PV.i32,
  };
};

/** The API's record of a supplier bean (fetched with `supplierRecordProjection`). */
export function supplierOf(supplier: Supplier): SupplierDto {
  return {
    id: supplier.id!,
    name: supplier.name ?? '',
    cnpj: supplier.cnpj ?? '',
    contacts: (supplier.contacts ?? []).map((c) => ({ name: c.name ?? '', phone: c.phone ?? '', email: c.email ?? '' })),
    leadDays: supplier.leadDays ?? 0,
  };
}

/** The API's row of a supplier bean (fetched with `supplierRowProjection`). */
export function supplierRowOf(supplier: Supplier): SupplierRow {
  return { ...supplierOf(supplier), productCount: supplier.productCount ?? 0, openOrders: supplier.openOrderCount ?? 0 };
}

/** A supplier bean from the API's record (for the writes). */
export function supplierBeanOf(supplier: Omit<SupplierDto, 'id'> & { id?: number }): Supplier {
  const bean = new Supplier();
  if (supplier.id !== undefined) bean.id = supplier.id;
  bean.name = supplier.name;
  bean.cnpj = supplier.cnpj;
  bean.contacts = supplier.contacts.map((c) => ({ name: c.name, phone: c.phone, email: c.email }));
  bean.leadDays = supplier.leadDays;
  return bean;
}

/** The row of a supplier (one query), or `null`. */
export async function supplierRowById(repo: PetshopRepo, id: number): Promise<SupplierRow | null> {
  // prettier-ignore
  const supplier = await repo.suppliers.fetchById(id, supplierRowProjection());
  return supplier ? supplierRowOf(supplier) : null;
}

/** Every supplier's name, by id (the product and stock listings). */
export async function supplierNames(repo: PetshopRepo): Promise<Map<number, string>> {
  // prettier-ignore
  const suppliers = await fetchAll(repo.suppliers, new SupplierCriteria()
    .withProjection({ id: PV.i64, name: PV.str }));
  return new Map(suppliers.map((s) => [s.id!, s.name ?? '']));
}

/** A supplier's name ('' when there is none). */
export async function supplierName(repo: PetshopRepo, id: number): Promise<string> {
  // prettier-ignore
  return (await repo.suppliers.fetchById(id, { id: PV.i64, name: PV.str }))?.name ?? '';
}
