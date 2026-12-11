/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `catalog` subject on the server: the Resources for products, categories, tags and the spreadsheet import (the table the worker router uses).
 */
import type { ResourceClass } from '../../rest/resource';
import { CategoryQueryResource } from './CategoryQueryResource';
import { CategoryUpdateResource } from './CategoryUpdateResource';
import { ProductCreateResource } from './ProductCreateResource';
import { ProductDeleteResource } from './ProductDeleteResource';
import { ProductGetResource } from './ProductGetResource';
import { ProductImportResource } from './ProductImportResource';
import { ProductQueryResource } from './ProductQueryResource';
import { ProductUpdateResource } from './ProductUpdateResource';
import { TagQueryResource } from './TagQueryResource';

export {
  CategoryQueryResource,
  CategoryUpdateResource,
  ProductCreateResource,
  ProductDeleteResource,
  ProductGetResource,
  ProductImportResource,
  ProductQueryResource,
  ProductUpdateResource,
  TagQueryResource,
};

/** The subject's Resources, in the router's lookup order. */
export const CATALOG_RESOURCES: readonly ResourceClass[] = [
  ProductQueryResource,
  ProductGetResource,
  ProductCreateResource,
  ProductUpdateResource,
  ProductDeleteResource,
  ProductImportResource,
  CategoryQueryResource,
  CategoryUpdateResource,
  TagQueryResource,
];
