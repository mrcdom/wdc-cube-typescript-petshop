/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Products: the list (category tree, tag cloud, search, advanced filters with price and stock
 * range, chips of the filters in use, server-paginated grid), the product record (data and stock per
 * unit) and the spreadsheet import dialog.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { ProductDetailScope, ProductImportScope, ProductListScope } from 'petshop-frontend-presentation/products';
import { DIALOG_SIZES } from '../../v-root';
import { ProductListView } from './v-products/v-product-list';
import { ProductDetailView } from './v-products/v-product-detail';
import { ProductImportView } from './v-products/v-product-import';
import './v-products/v-product-list.css';
import './v-products/category-tree.css';
import './v-products/v-product-list-filters.css';
import './v-products/v-product-detail.css';
import './v-products/v-product-import.css';
import './v-product-categories.css';

export { ProductListView } from './v-products/v-product-list';
export { ProductDetailView } from './v-products/v-product-detail';
export { ProductImportView } from './v-products/v-product-import';

/** Registers the product views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ProductListScope, ProductListView);
  rv(ProductDetailScope, ProductDetailView);
  rv(ProductImportScope, ProductImportView);
  DIALOG_SIZES.set(ProductImportScope, 'lg');
}
