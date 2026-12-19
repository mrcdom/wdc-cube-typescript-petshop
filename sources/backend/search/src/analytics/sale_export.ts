/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sale export over the index (`SearchAnalytics.saleRows`): the documents read by `stream` (a point in time,
 * `search_after`), in the order of the sort keys (`sortKey`: the Portuguese collation as code points), the ties by
 * key; each document a sale bean, as the SQL repository reads the row.
 */
import { Sale, type SaleRowField, type SaleRowOrder } from 'petshop-backend-domain';
import type { PaymentMethod, SaleStatus } from 'petshop-shared-api';
import { ProjectionValues } from 'wdc-persistence-domain';
import type { DocQuery, DocSort, EsQuery } from 'wdc-persistence-elastic';
import type { SaleDocument } from '../sale/sale_document';

const PV = ProjectionValues.INSTANCE;

/** How many sales one step of the export's `stream` reads. */
const EXPORT_BATCH = 5_000;

/** What the export reads of a sale's document: the row. */
// prettier-ignore
const ROW: SaleDocument = {
  id:           PV.i64,
  unitId:       PV.i64,
  unitName:     PV.str,
  cashId:       PV.i64,
  sellerId:     PV.i64,
  sellerName:   PV.str,
  customerId:   PV.i64,
  customerName: PV.str,
  status:       PV.str,
  total:        PV.i32,
  at:           PV.str,
  itemCount:    PV.i32,
  payments:     [{ method: PV.str, amount: PV.i32, installments: PV.i32 }],
};

/** The first `first` sales of `where` (`first` above 0), in the `order` (the ties by key), as beans. */
export async function* exportedSales(sales: DocQuery<SaleDocument>, where: EsQuery | null, order: readonly SaleRowOrder[], first: number): AsyncIterable<Sale> {
  const orderBy = [...order.map(({ field, desc }) => sortOf(sales, field, desc === true)), sales.field('id').asc()];
  for await (const doc of sales.stream(ROW, where, { orderBy, first, batch: Math.min(first, EXPORT_BATCH) })) {
    yield saleOf(doc);
  }
}

/** The sort of a field of the rows: its sort key for a name, the value itself for the others. */
function sortOf(sales: DocQuery<SaleDocument>, field: SaleRowField, desc: boolean): DocSort {
  const f = (name: keyof SaleDocument) => (desc ? sales.field(name).desc() : sales.field(name).asc());
  switch (field) {
    case 'sellerName':
      return f('sellerSort');
    case 'customerName':
      return f('customerSort');
    case 'unitName':
      return f('unitSort');
    default:
      return f(field);
  }
}

/** The sale bean of a document read with `ROW`, as the SQL repository reads the row. */
function saleOf(doc: SaleDocument): Sale {
  const sale = new Sale();
  sale.id = doc.id!;
  sale.unit = { id: doc.unitId!, ...(doc.unitName !== undefined && { name: doc.unitName }) };
  if (doc.cashId !== undefined) sale.cashRegister = { id: doc.cashId };
  if (doc.sellerId !== undefined) sale.seller = { id: doc.sellerId, ...(doc.sellerName !== undefined && { name: doc.sellerName }) };
  if (doc.customerId !== undefined) sale.customer = { id: doc.customerId, ...(doc.customerName !== undefined && { name: doc.customerName }) };
  sale.status = doc.status as SaleStatus;
  sale.total = doc.total ?? 0;
  sale.at = doc.at ?? '';
  sale.itemCount = doc.itemCount ?? 0;
  sale.payments = (doc.payments ?? []).map((p) => ({ method: p.method as PaymentMethod, amount: p.amount ?? 0, installments: p.installments ?? 1 }));
  return sale;
}
