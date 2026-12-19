/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The TanStack Table pieces the `ClientGrid` uses: the enabled features, the column filter and the sort order.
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

/** Text without accents and case, for the filter. */
function plainText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Column filter: text contains; numeric ones also accept `>10`, `<=3`, `=0`.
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

/** A cell's raw value (`ClientColumn.value`); absent in a row that lacks it. */
type CellValue = string | number | null | undefined;

/** Sort order: numbers by value, text by Portuguese collation. */
export const compare = (x: CellValue, y: CellValue) =>
  typeof x === 'number' && typeof y === 'number' ? x - y : I18n.INSTANCE.compare(String(x ?? ''), String(y ?? ''));
