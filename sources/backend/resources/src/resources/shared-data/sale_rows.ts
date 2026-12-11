/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Sale rows and the item name.
 */
import { Translator } from '../../i18n/i18n';
import type { Sale, SaleSummary } from 'petshop-shared-api';
import { UserCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { customerNames } from './customer_rows';
import { unitById, unitsById } from './unit_rows';
import type { PetshopRepo } from 'petshop-backend-domain';
import { userName } from './user_name';

/** Sale row (without the items). */
export async function saleRow(repo: PetshopRepo, sale: Sale): Promise<SaleSummary> {
  const { items, ...rest } = sale;
  return {
    ...rest,
    sellerName: await userName(repo, sale.sellerId),
    customerName: sale.customerId ? ((await customerNames(repo, [sale.customerId])).get(sale.customerId) ?? '') : '',
    unitName: (await unitById(repo, sale.unitId))?.name ?? '',
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    methods: [...new Set(sale.payments.map((p) => p.method))],
  };
}

/**
 * Sale rows in bulk (listings): sellers, customers and units read once, instead of three reads per sale. Same
 * result as `saleRow`.
 */
export async function saleRows(repo: PetshopRepo, sales: readonly Sale[]): Promise<SaleSummary[]> {
  if (sales.length === 0) return [];
  const customerIds = [...new Set(sales.flatMap((s) => (s.customerId ? [s.customerId] : [])))];
  const [users, units, customerName] = await Promise.all([repo.users.list(new UserCriteria()), unitsById(repo), customerNames(repo, customerIds)]);
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const unitName = new Map([...units.values()].map((u) => [u.id, u.name]));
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
export async function itemName(repo: PetshopRepo, item: Sale['items'][number]): Promise<string> {
  return item.kind === 'product'
    ? ((await repo.products.fetchById(item.refId, { id: ProjectionValues.INSTANCE.i64, name: ProjectionValues.INSTANCE.str }))?.name ??
        Translator.of(repo.context.locale).t('fallback.deletedProduct'))
    : ((await repo.services.fetchById(item.refId))?.name ?? Translator.of(repo.context.locale).t('fallback.deletedService'));
}
