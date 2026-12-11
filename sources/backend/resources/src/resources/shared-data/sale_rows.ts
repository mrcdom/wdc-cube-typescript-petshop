/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Sale rows and the item name.
 */
import { Translator } from '../../i18n/i18n';
import type { Sale, SaleSummary } from 'petshop-shared-api';
import { CustomerCriteria, UnitCriteria, UserCriteria } from 'petshop-backend-domain';
import type { PetshopData } from 'petshop-backend-domain';
import { userName } from './user_name';

/** Sale row (without the items). */
export async function saleRow(data: PetshopData, sale: Sale): Promise<SaleSummary> {
  const { items, ...rest } = sale;
  return {
    ...rest,
    sellerName: await userName(data, sale.sellerId),
    customerName: sale.customerId ? ((await data.customers.fetchById(sale.customerId))?.name ?? '') : '',
    unitName: (await data.units.fetchById(sale.unitId))?.name ?? '',
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    methods: [...new Set(sale.payments.map((p) => p.method))],
  };
}

/**
 * Sale rows in bulk (listings): sellers, customers and units read once, instead of three reads per sale. Same
 * result as `saleRow`.
 */
export async function saleRows(data: PetshopData, sales: readonly Sale[]): Promise<SaleSummary[]> {
  if (sales.length === 0) return [];
  const customerIds = [...new Set(sales.flatMap((s) => (s.customerId ? [s.customerId] : [])))];
  const [users, units, customers] = await Promise.all([
    data.users.list(new UserCriteria()),
    data.units.list(new UnitCriteria()),
    customerIds.length <= 20
      ? Promise.all(customerIds.map((id) => data.customers.fetchById(id))).then((list) => list.filter((c) => c !== null))
      : data.customers.list(new CustomerCriteria()),
  ]);
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const unitName = new Map(units.map((u) => [u.id, u.name]));
  const customerName = new Map(customers.map((c) => [c.id, c.name]));
  return sales.map((sale) => {
    const { items, ...rest } = sale;
    return {
      ...rest,
      sellerName: sale.sellerId ? (userName.get(sale.sellerId) ?? '') : '',
      customerName: sale.customerId ? (customerName.get(sale.customerId) ?? '') : '',
      unitName: unitName.get(sale.unitId) ?? '',
      itemCount: items.reduce((s, i) => s + i.quantity, 0),
      methods: [...new Set(sale.payments.map((p) => p.method))],
    };
  });
}

/** Name of the sale item (product or service). */
export async function itemName(data: PetshopData, item: Sale['items'][number]): Promise<string> {
  return item.kind === 'product'
    ? ((await data.products.fetchById(item.refId))?.name ?? Translator.of(data.context.locale).t('fallback.deletedProduct'))
    : ((await data.services.fetchById(item.refId))?.name ?? Translator.of(data.context.locale).t('fallback.deletedService'));
}
