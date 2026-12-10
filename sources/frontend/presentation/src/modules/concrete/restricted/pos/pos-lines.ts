/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Linhas do PDV: o resultado da busca e os atalhos de serviços.
 */
import { formatMoney, type AnimalSize, type Service } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import type { ProductRow } from 'petshop-shared-api';

/** Produto encontrado na busca do PDV (o que o PDV lê da linha de produto). */
export type PosProductHit = Pick<ProductRow, 'id' | 'name' | 'sku' | 'ean' | 'price' | 'stock' | 'active' | 'categoryName'>;

/** Categorias de serviço vendidas no balcão (hospedagem tem fluxo próprio). */
const COUNTER_CATEGORIES_EXCLUDED = ['hospedagem'];

/** Quantos atalhos de serviço o PDV mostra. */
export const SHORTCUT_COUNT = 8;

/** Um item encontrado na busca (produto ou serviço). */
export interface SearchHit {
  /** `p<id>` ou `s<id>`: id da linha. */
  readonly key: string;
  readonly kind: 'produto' | 'servico';
  readonly refId: number;
  readonly name: string;
  /** SKU e categoria, ou a duração do serviço. */
  readonly detail: string;
  /** Centavos (do serviço, no porte escolhido). */
  readonly price: number;
  readonly priceLabel: string;
  readonly stockLabel: string;
  /** Pode entrar no carrinho (produto com estoque; serviço sempre). */
  readonly available: boolean;
}

/** Atalho de um serviço (botão do teclado de atalhos). */
export interface ShortcutLine {
  readonly refId: number;
  readonly name: string;
  readonly category: string;
  /** Cor do serviço na agenda (o botão usa a mesma). */
  readonly color: string;
  readonly priceLabel: string;
}

/** Texto sem acento e sem caixa, para comparar. */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Serviço vendido no balcão. */
export function isCounterService(service: Service): boolean {
  return !COUNTER_CATEGORIES_EXCLUDED.includes(service.category) && service.prices.M > 0;
}

/** O produto encontrado, como linha. */
export function productHitOf(product: PosProductHit): SearchHit {
  const available = product.active && product.stock > 0;
  return {
    key: `p${product.id}`,
    kind: 'produto',
    refId: product.id,
    name: product.name,
    detail: `${product.sku} · ${product.categoryName}`,
    price: product.price,
    priceLabel: formatMoney(product.price),
    stockLabel: product.stock > 0 ? t('pos.inStock', { count: String(product.stock) }) : t('pos.noStock'),
    available,
  };
}

/** O serviço encontrado, como linha, com o preço do porte. */
export function serviceHitOf(service: Service, size: AnimalSize): SearchHit {
  return {
    key: `s${service.id}`,
    kind: 'servico',
    refId: service.id,
    name: service.name,
    detail: t('pos.serviceDetail', { minutes: String(service.minutes), size }),
    price: service.prices[size],
    priceLabel: formatMoney(service.prices[size]),
    stockLabel: '',
    available: true,
  };
}

/** Os atalhos: os primeiros serviços de balcão, um de cada categoria antes de repetir. */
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
