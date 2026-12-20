/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products/suggest` on the server: the names (in the request's language) and the SKUs that have the text,
 * accents and case aside (the list repository's `distinctValues` by a text: the exact one, then those that start with
 * it, then those that have it elsewhere), over the products the list's other filters select (`active` too). The two lists
 * merge by that rank — the names before the SKUs of the same rank — cut to `PRODUCT_SUGGESTIONS_MAX`.
 */
import { PRODUCT_SUGGESTIONS_MAX, ProductSuggest, type ProductSuggestion, type ProductSuggestionKind } from 'petshop-shared-api';
import { Words, type DistinctValues } from 'wdc-persistence-domain';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { memo, readCategoryTree } from '../shared-data';
import { productListCriteria } from './product_list_criteria';

export class ProductSuggestImpl extends ApiImpl<ProductSuggest> {
  constructor() {
    super(ProductSuggest);
  }

  async execute(action: ProductSuggest, session: ServerSession): Promise<ProductSuggest.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const d = caller.repo;
    const text = action.search?.trim() ?? '';
    if (!text) return action.outcome({ suggestions: [] });
    if (action.unit !== undefined) await assertUnit(caller, action.unit);
    const tree = await memo(d, 'categories:tree', () => readCategoryTree(d));
    // prettier-ignore
    const criteria = productListCriteria({
      unit:     action.unit,
      category: action.category,
      tags:     action.tags,
      price:    action.price,
      stock:    action.stock,
      active:   action.active,
      supplier: action.supplier,
    }, tree);
    const options = { limit: PRODUCT_SUGGESTIONS_MAX, text };
    // prettier-ignore
    const [names, skus] = await Promise.all([
      d.productList.distinctValues('name', criteria, options),
      d.productList.distinctValues('sku',  criteria, options),
    ]);
    return action.outcome({ suggestions: merged(Words.fold(text), [suggestionsOf('name', names), suggestionsOf('sku', skus)]) });
  }
}

/** The values of a field as suggestions of a kind. */
function suggestionsOf(kind: ProductSuggestionKind, found: DistinctValues): ProductSuggestion[] {
  return found.values.filter((v) => v.value !== null).map((v) => ({ kind, value: String(v.value), count: v.count }));
}

/** 0: starts with the text (the exact one included); 1: has it elsewhere. */
function rankOf(suggestion: ProductSuggestion, folded: string): number {
  return Words.fold(suggestion.value).startsWith(folded) ? 0 : 1;
}

/** The lists merged by rank, each list's order kept, the first lists first within a rank; cut to the most. */
function merged(folded: string, lists: readonly ProductSuggestion[][]): ProductSuggestion[] {
  const all = lists.flat().map((suggestion, index) => ({ suggestion, index, rank: rankOf(suggestion, folded) }));
  return all
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, PRODUCT_SUGGESTIONS_MAX)
    .map((r) => r.suggestion);
}
