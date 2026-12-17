/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `catalog` subject on the server: the implementations for products, categories, tags and the spreadsheet import (the table the worker router uses).
 */
import type { ApiImpl } from '../../rest/api-impl';
import { CategoryQueryImpl } from './CategoryQueryImpl';
import { CategoryUpdateImpl } from './CategoryUpdateImpl';
import { ProductCreateImpl } from './ProductCreateImpl';
import { ProductDeleteImpl } from './ProductDeleteImpl';
import { ProductGetImpl } from './ProductGetImpl';
import { ProductImportImpl } from './ProductImportImpl';
import { ProductQueryImpl } from './ProductQueryImpl';
import { ProductUpdateImpl } from './ProductUpdateImpl';
import { TagQueryImpl } from './TagQueryImpl';

export {
  CategoryQueryImpl,
  CategoryUpdateImpl,
  ProductCreateImpl,
  ProductDeleteImpl,
  ProductGetImpl,
  ProductImportImpl,
  ProductQueryImpl,
  ProductUpdateImpl,
  TagQueryImpl,
};

/** The subject's implementations, in the router's lookup order. */
export const CATALOG_API: readonly ApiImpl[] = [
  new ProductQueryImpl(),
  new ProductGetImpl(),
  new ProductCreateImpl(),
  new ProductUpdateImpl(),
  new ProductDeleteImpl(),
  new ProductImportImpl(),
  new CategoryQueryImpl(),
  new CategoryUpdateImpl(),
  new TagQueryImpl(),
];
