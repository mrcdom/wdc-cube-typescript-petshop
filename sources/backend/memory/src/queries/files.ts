/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `files` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const files: QueryMapping<'files'> = () => (b) =>
  b.addCriterion('fileId', (r: Row<'files'>) => r.id).addCriterion('userId', (r: Row<'files'>) => r.userId);
