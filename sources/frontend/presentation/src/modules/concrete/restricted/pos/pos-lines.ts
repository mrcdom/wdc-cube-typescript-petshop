/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * POS lines: the search result and the service shortcuts.
 */
import { formatMoney, type AnimalSize, type Service } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import type { ProductRow } from 'petshop-shared-api';

/** Product found in the POS search (what the POS reads from the product row). */
export type PosProductHit = Pick<ProductRow, 'id' | 'name' | 'sku' | 'ean' | 'price' | 'stock' | 'active' | 'categoryName'>;

/** Service categories sold at the counter (boarding has its own flow). */
const COUNTER_CATEGORIES_EXCLUDED = ['boarding'];

/** How many service shortcuts the POS shows. */
export const SHORTCUT_COUNT = 8;

/** An item found in the search (product or service). */
export interface SearchHit {
  /** `p<id>` or `s<id>`: row id. */
  readonly key: string;
  readonly kind: 'product' | 'service';
  readonly refId: number;
  readonly name: string;
  /** SKU and category, or the service duration. */
  readonly detail: string;
  /** Cents (of the service, at the chosen size). */
  readonly price: number;
  readonly priceLabel: string;
  readonly stockLabel: string;
  /** Can go into the cart (a product with stock; a service always). */
  readonly available: boolean;
}

/** Shortcut of a service (button of the shortcut keypad). */
export interface ShortcutLine {
  readonly refId: number;
  readonly name: string;
  readonly category: string;
  /** Color of the service in the schedule (the button uses the same). */
  readonly color: string;
  readonly priceLabel: string;
}

/** Text without accents and without case, for comparing. */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Service sold at the counter. */
export function isCounterService(service: Service): boolean {
  return !COUNTER_CATEGORIES_EXCLUDED.includes(service.category) && service.prices.M > 0;
}

/** O produto encontrado, como linha. */
export function productHitOf(product: PosProductHit): SearchHit {
  const available = product.active && product.stock > 0;
  return {
    key: `p${product.id}`,
    kind: 'product',
    refId: product.id,
    name: product.name,
    detail: `${product.sku} · ${product.categoryName}`,
    price: product.price,
    priceLabel: formatMoney(product.price),
    stockLabel: product.stock > 0 ? t('pos.inStock', { count: String(product.stock) }) : t('pos.noStock'),
    available,
  };
}

/** The service found, as a row, with the size's price. */
export function serviceHitOf(service: Service, size: AnimalSize): SearchHit {
  return {
    key: `s${service.id}`,
    kind: 'service',
    refId: service.id,
    name: service.name,
    detail: t('pos.serviceDetail', { minutes: String(service.minutes), size }),
    price: service.prices[size],
    priceLabel: formatMoney(service.prices[size]),
    stockLabel: '',
    available: true,
  };
}

/** The shortcuts: the first counter services, one of each category before repeating. */
export function shortcutsOf(services: readonly Service[], size: AnimalSize): ShortcutLine[] {
  const counter = services.filter(isCounterService);
  const firsts: Service[] = [];
  const seen = new Set<string>();
  for (const service of counter) {
    if (!seen.has(service.category)) {
      seen.add(service.category);
      firsts.push(service);
    }
  }
  const rest = counter.filter((service) => !firsts.includes(service));
  return [...firsts, ...rest].slice(0, SHORTCUT_COUNT).map((service) => ({
    refId: service.id,
    name: service.name,
    category: service.category,
    color: service.color,
    priceLabel: formatMoney(service.prices[size]),
  }));
}
