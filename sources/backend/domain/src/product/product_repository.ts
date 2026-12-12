/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Product } from './product';
import { ProductCriteria } from './product_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Product repository: the framework's `Repository` over the `Product` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - The name and the line are translatable (written in the request's language; on insert, also the default one); the
 *   tags are a JSON value. The stock levels are a relation (written by the stock subject), not an owned list.
 * - `delete` refuses empty criteria and products that still have stock levels.
 */
export interface ProductRepository extends Repository<Product, ProductCriteria, number> {}

/** The defaults of `ProductRepository` (the Java interface's default methods): the implementations delegate to them. */
export const ProductRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Product {
    return {
      id: PV.i64,
      sku: PV.str,
      ean: PV.str,
      name: PV.str,
      line: PV.str,
      category: { id: PV.i64 },
      tags: [],
      price: PV.i32,
      cost: PV.i32,
      supplier: { id: PV.i64 },
      active: PV.bool,
    };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: ProductRepository, id: number | null | undefined, projection?: Product | null): Promise<Product | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new ProductCriteria().productId().eq(id), projection);
  },
} as const;
