/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the product list's search box: the text typed, the search applied and the suggestions offered as the
 * person types (the popover). Which suggestion is highlighted is the view's.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../../i18n/i18n';
import { formatQuantity } from '../../catalog-format';
import type { ProductSuggestion } from 'petshop-shared-api';

/** A suggestion of the search box, as the popover lists it. */
export interface SuggestionOption {
  /** Unique in the list: `name:<value>` or `sku:<value>`. */
  id: string;
  kind: ProductSuggestion['kind'];
  /** The exact value the list is filtered by when chosen (the name or the SKU, by `kind`). */
  value: string;
  /** "Nome", "SKU". */
  kindLabel: string;
  /** The products it lists when chosen. */
  count: number;
  /** "3 produtos". */
  countLabel: string;
}

/** The server's suggestions as the popover's rows. */
export function suggestionOptions(suggestions: readonly ProductSuggestion[]): SuggestionOption[] {
  return suggestions.map((s) => ({
    id: `${s.kind}:${s.value}`,
    kind: s.kind,
    value: s.value,
    kindLabel: s.kind === 'sku' ? t('products.list.suggestionSku') : t('products.list.suggestionName'),
    count: s.count,
    countLabel: t('products.count', { count: s.count, qty: formatQuantity(s.count) }),
  }));
}

/** The product list's search box. */
@Observable
export class ProductSearchBoxScope extends Scope {
  /** Text typed (mirror of the typing). */
  @observe() text = '';
  /** Applied search (from the address): the words, or the exact name or SKU chosen. */
  @observe() search?: string;
  /** The suggestions for the text typed (empty: the popover closed). */
  @observe() suggestions: SuggestionOption[] = [];

  /** Mirror of the typing; asks for the suggestions a moment after the last key. */
  onSyncText = Scope.SYNC_ACTION_STRING;
  /** Applies the typed search (Enter, the button). */
  onSearch = Scope.ASYNC_ACTION;
  /** Applies a suggestion (`SuggestionOption.id`): the list by its exact name or SKU. */
  onPick = Scope.ASYNC_ACTION_STRING;
  /** Closes the suggestions (Escape, leaving the box) until the next key. */
  onDismiss = Scope.SYNC_ACTION;
}
