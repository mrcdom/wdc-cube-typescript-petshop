/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `passwords` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const passwords: QueryMapping<'passwords'> = () => (b) => b.addCriterion('userId', (r: Row<'passwords'>) => r.id);
