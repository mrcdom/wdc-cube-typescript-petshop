/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { DistinctValues, DistinctValuesOptions } from 'wdc-persistence-domain';
import type { CountGroup } from '../count_each';
import type { ProductCriteria } from './product_criteria';
import type { ProductDistinctField } from './product_list_repository';

/**
 * What the list's panel reads under one criteria (`ProductListRepository.panelOf`): the values of some fields, as
 * `distinctValues` reads them with the options (no text), and the count of each case, as `countEach` (by its group).
 */
export interface ProductPanelAsk<F extends ProductDistinctField, K extends string> {
  readonly fields: readonly F[];
  readonly options: Pick<DistinctValuesOptions, 'limit' | 'blank'>;
  readonly cases: { readonly [P in K]: ProductCriteria };
  readonly group?: CountGroup;
}

/** The answers of a {@link ProductPanelAsk}: each field's values and each case's count. */
export interface ProductPanel<F extends ProductDistinctField, K extends string> {
  readonly values: Record<F, DistinctValues>;
  readonly counts: Record<K, number>;
}
