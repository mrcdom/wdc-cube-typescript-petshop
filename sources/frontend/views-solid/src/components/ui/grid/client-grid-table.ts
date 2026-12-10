/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * As peças do TanStack Table que a `ClientGrid` usa: as funcionalidades ligadas, o filtro de coluna e a ordem.
 */
import {
  aggregationFn_sum,
  columnFilteringFeature,
  columnGroupingFeature,
  createExpandedRowModel,
  createFilteredRowModel,
  createGroupedRowModel,
  createSortedRowModel,
  rowAggregationFeature,
  rowExpandingFeature,
  rowSortingFeature,
  tableFeatures,
} from '@tanstack/table-core';
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';
import { I18n } from 'petshop-frontend-presentation/i18n';

/** Texto sem acento e sem caixa, para o filtro. */
function plainText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Filtro de coluna: texto contém; nas numéricas aceita também `>10`, `<=3`, `=0`.
 */
export function matcher(filter: string): (value: string | number) => boolean {
  const text = filter.trim();
  const compare = /^(>=|<=|>|<|=)\s*(-?[\d.,]+)$/.exec(text);
  if (compare) {
    const limit = Number(compare[2]!.replace(/\./g, '').replace(',', '.'));
    const op = compare[1];
    return (value) => {
      if (typeof value !== 'number') return false;
      return op === '>' ? value > limit : op === '<' ? value < limit : op === '>=' ? value >= limit : op === '<=' ? value <= limit : value === limit;
    };
  }
  const needle = plainText(text);
  return (value) => plainText(String(value)).includes(needle);
}

export const features = tableFeatures({
  coreReactivityFeature: storeReactivityBindings(),
  columnFilteringFeature,
  columnGroupingFeature,
  rowAggregationFeature,
  rowSortingFeature,
  rowExpandingFeature,
  filteredRowModel: createFilteredRowModel(),
  groupedRowModel: createGroupedRowModel(),
  sortedRowModel: createSortedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  aggregationFns: { sum: aggregationFn_sum },
});

/** Ordem: números pelo valor, textos pelo português. */
export const compare = (x: unknown, y: unknown) =>
  typeof x === 'number' && typeof y === 'number' ? x - y : I18n.INSTANCE.compare(String(x ?? ''), String(y ?? ''));
