/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Produtos: a lista (árvore de categorias, nuvem de tags, busca, filtros avançados com faixa de preço e
 * estoque, chips dos filtros em uso, grade paginada no servidor), a ficha do produto (dados e estoque por
 * unidade) e o diálogo de importação de planilha.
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

/** Registra as views de produtos. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ProductListScope, ProductListView);
  rv(ProductDetailScope, ProductDetailView);
  rv(ProductImportScope, ProductImportView);
  DIALOG_SIZES.set(ProductImportScope, 'lg');
}
