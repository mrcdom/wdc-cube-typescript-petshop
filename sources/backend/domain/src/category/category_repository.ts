/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Category } from './category';
import { CategoryCriteria } from './category_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Category repository: the framework's `Repository` over the `Category` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - The attributes and relations are owned lists (`category_attributes`, `category_relations`): inserted with the
 *   category, rewritten by `update` when projected and changed, deleted with it. The attributes are a translatable
 *   list: a write changes the request language's list (on insert, also the default one) and keeps the others.
 * - `delete` refuses empty criteria and categories that still have products.
 * - `productCount` is derived (the category's own products), read-only.
 */
export interface CategoryRepository extends Repository<Category, CategoryCriteria, number> {}

/** The defaults of `CategoryRepository` (the Java interface's default methods): the implementations delegate to them. */
export const CategoryRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Category {
    return { id: PV.i64, parent: { id: PV.i64 }, name: PV.str };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: CategoryRepository, id: number | null | undefined, projection?: Category | null): Promise<Category | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new CategoryCriteria().categoryId().eq(id), projection);
  },
} as const;
