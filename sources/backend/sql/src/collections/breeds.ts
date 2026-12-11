/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `breeds` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const breeds: CollectionDef = {
  fields: ['id:id', 'speciesId:text', 'group:text', 'name:text', 'size:text?'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
