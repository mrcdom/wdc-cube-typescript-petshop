/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Server-side sorting (for the TDataGrid controlled mode): the terms of the action's `sort` field (the codec accepts
 * only the action's fields). The text searches are repository criteria (`search().words(q)`, in the query). Paging
 * by the action's fields is `listPage` (rest/params.ts). The sort itself is the domain's (`util/sort`: also the sale
 * export's over SQL).
 */
import type { SortValue } from 'petshop-backend-domain/util/sort';

export { compareValues, sortBy, type Sortable, type SortValue } from 'petshop-backend-domain/util/sort';

/** The getters of exactly the fields the API accepts in `sort` (the action's list). */
export type SortableFields<T, F extends readonly string[]> = Record<F[number], (record: T) => SortValue>;
