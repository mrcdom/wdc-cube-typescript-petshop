/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `categories` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const categories: QueryMapping<'categories'> = () => (b) =>
  b.addCriterion('categoryId', (r: Row<'categories'>) => r.id).addCriterion('parentId', (r: Row<'categories'>) => r.parentId);
