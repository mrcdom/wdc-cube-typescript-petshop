/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Types of the grid with client-side data.
 */
import { type Element } from 'solid-js';

export type ClientColumn<T> = {
  id: string;
  header: string;
  /** The raw cell value: filters, sorts, groups and sums. */
  value: (row: T) => string | number;
  /** The cell rendering (default: the formatted value). */
  cell?: (row: T) => Element;
  /** Formats a number (cell, group and total). */
  format?: (value: number) => string;
  align?: 'left' | 'right' | 'center';
  width?: string;
  /** No filter or sorting (actions column). */
  plain?: boolean;
  /** Sum in the groups and the footer. */
  sum?: boolean;
};

export type ClientGridProps<T> = {
  columns: readonly ClientColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string | number;
  /** Id of the grouping column (empty: flat list). */
  groupBy?: string | undefined;
  loading?: boolean;
  error?: string | undefined;
  onRetry?: () => void;
  empty?: string;
  rowClass?: (row: T) => string | undefined;
  class?: string;
  ariaLabel?: string;
  /** Height of each row, in px (virtual scrolling needs it fixed). */
  rowHeight?: number;
};

export type Item<T> =
  { kind: 'group'; key: string; id: string; label: string; count: number; sums: Record<string, number>; open: boolean } | { kind: 'row'; key: string; row: T };
