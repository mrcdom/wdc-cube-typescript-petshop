/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `breeds` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const breeds: CollectionDef = {
  fields: ['id:id', 'speciesId:text', 'group:text', 'name:text', 'size:text?'],
  criteria: { breedId: 'id', speciesId: 'speciesId', group: 'group', name: 'name' },
};
