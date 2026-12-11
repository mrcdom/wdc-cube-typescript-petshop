/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sale as the API sees it: the projections the resources fetch with, and the bean → DTO conversion (the record,
 * `Sale`, and the list row, `SaleSummary`). The row comes from a single query: the names of the seller, the customer
 * and the unit and the item count are fields of the projection (`Sale.seller`, `customer`, `unit`, `itemCount`), not
 * reads joined here. And the name of an item (product or service).
 */
import { Translator } from '../../i18n/i18n';
import type { Sale as SaleDto, SaleItem as SaleItemDto, SaleSummary } from 'petshop-shared-api';
import { fetchAll, type PetshopRepo, type Sale, type SaleCriteria, type SaleItem } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

/** The payments' fields. */
const paymentsProjection = () => PV.singletonList({ method: 'cash' as const, amount: PV.i32, installments: PV.i32 });

/** The record's fields (with the items, the payments and the keys of the relations): what the API's `Sale` has. */
export function saleRecordProjection(): Sale {
  return {
    id: PV.i64,
    unit: { id: PV.i64 },
    cashRegister: { id: PV.i64 },
    seller: { id: PV.i64 },
    customer: { id: PV.i64 },
    status: 'draft',
    items: PV.singletonList({ kind: 'product' as const, refId: PV.i64, quantity: PV.i32, price: PV.i32, discount: PV.i32 }),
    payments: paymentsProjection(),
    total: PV.i32,
    at: PV.str,
  };
}

/** The list row: the record without the items, plus the names of the seller, the customer and the unit and the item count. */
export function saleRowProjection(): Sale {
  return {
    id: PV.i64,
    unit: { id: PV.i64, name: PV.str },
    cashRegister: { id: PV.i64 },
    seller: { id: PV.i64, name: PV.str },
    customer: { id: PV.i64, name: PV.str },
    status: 'draft',
    payments: paymentsProjection(),
    total: PV.i32,
    at: PV.str,
    itemCount: PV.i32,
  };
}

/** The detail: the row with the items. */
export function saleDetailProjection(): Sale {
  return { ...saleRowProjection(), items: saleRecordProjection().items! };
}

/** The API's item of a bean. */
export function saleItemOf(item: SaleItem): SaleItemDto {
  return { kind: item.kind ?? 'product', refId: item.refId ?? 0, quantity: item.quantity ?? 0, price: item.price ?? 0, discount: item.discount ?? 0 };
}

/** The API's record of a sale bean (fetched with `saleRecordProjection`). */
export function saleOf(sale: Sale): SaleDto {
  return {
    id: sale.id!,
    unitId: sale.unit?.id ?? 0,
    cashId: sale.cashRegister?.id ?? null,
    sellerId: sale.seller?.id ?? 0,
    customerId: sale.customer?.id ?? null,
    status: sale.status ?? 'draft',
    items: (sale.items ?? []).map(saleItemOf),
    payments: (sale.payments ?? []).map((p) => ({ method: p.method ?? 'cash', amount: p.amount ?? 0, installments: p.installments ?? 1 })),
    total: sale.total ?? 0,
    at: sale.at ?? '',
  };
}

/** The API's row of a sale bean (fetched with `saleRowProjection`). */
export function saleRowOf(sale: Sale): SaleSummary {
  const { items: _items, ...record } = saleOf(sale);
  return {
    ...record,
    sellerName: sale.seller?.name ?? '',
    customerName: sale.customer?.name ?? '',
    unitName: sale.unit?.name ?? '',
    itemCount: sale.itemCount ?? 0,
    methods: [...new Set(record.payments.map((p) => p.method))],
  };
}

/** The rows of the sales of the criteria, in its order (every page: for the services that sort and filter the rows). */
export async function saleRowsOf(repo: PetshopRepo, criteria: SaleCriteria): Promise<SaleSummary[]> {
  return (await fetchAll(repo.sales, criteria.withProjection(saleRowProjection()))).map(saleRowOf);
}

/** Name of the sale item (product or service). */
export async function itemName(repo: PetshopRepo, item: SaleItemDto): Promise<string> {
  return item.kind === 'product'
    ? ((await repo.products.fetchById(item.refId, { id: PV.i64, name: PV.str }))?.name ?? Translator.of(repo.context.locale).t('fallback.deletedProduct'))
    : ((await repo.services.fetchById(item.refId, { id: PV.i64, name: PV.str }))?.name ?? Translator.of(repo.context.locale).t('fallback.deletedService'));
}
