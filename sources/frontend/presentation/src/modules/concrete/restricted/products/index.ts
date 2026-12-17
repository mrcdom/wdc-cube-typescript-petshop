/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Public surface of the `products` area (package subpath).
 */
export * from './catalog-format';
export { productFacetsQuery, productQuery, productSuggestQuery, type ProductFilters } from './products.query';
export { ProductsKeys } from './products.key';
export { NO_FILTERS, ProductsPresenter, type ProductsWhere } from './products.presenter';
export { ProductsScope } from './products.scope';
export { PRODUCT_SORT_FIELDS, productGridRow, type ProductGridRow } from './products-table';
export type * from './products.types';
export { buildCategoryGraph, type ConceptPosition } from './categories/category-graph';
export {
  canReparent,
  categoryIdOf,
  cleanCategoryName,
  conceptId,
  descendantsOf,
  findCategory,
  nextCategoryId,
  parseAttributes,
  removeCategory,
  replaceCategory,
  withoutRelation,
} from './categories/category-model';
export { parseGraphView, parsePositions } from './categories/category-preferences';
export { categoryOptions, draftOf, emptyForm, formChanged, formOf, levelRows, supplierOptions, type FormValues } from './detail/product-detail-form';
export { ProductListKeys } from './list/product-list.key';
export { ProductListPresenter } from './list/product-list.presenter';
export {
  bucketRange,
  categoryOptionsOf,
  countsWithDescendants,
  priceBucketOptions,
  tagOptionsOf,
  type CategoryCount,
  type PriceBucketOption,
} from './list/product-facets';
export {
  ProductSearchBoxPresenter,
  SUGGEST_DELAY_MS,
  SUGGEST_MIN_LENGTH,
  type ProductSearchBoxHandlers,
  type SuggestFilters,
} from './list/search-box/product-search-box.presenter';
export { ProductSearchBoxScope, suggestionOptions, type SuggestionOption } from './list/search-box/product-search-box.scope';
export { ProductListScope, type ActiveFilter, type CategoryOption, type TagOption } from './list/product-list.scope';
export { ProductImportKeys } from './list/import/product-import.key';
export { IMPORT_POLL_MS, importTemplateCsv, ProductImportPresenter } from './list/import/product-import.presenter';
export { IMPORT_COLUMNS, ProductImportScope, type ImportErrorRow, type ImportPhase } from './list/import/product-import.scope';
export { PRODUCT_TABS, ProductDetailKeys, type ProductTab } from './detail/product-detail.key';
export { ProductDetailPresenter } from './detail/product-detail.presenter';
export { PRODUCT_TAB_LABELS, ProductDetailScope, type ChoiceOption, type LevelRow } from './detail/product-detail.scope';
export { ProductCategoriesKeys } from './categories/product-categories.key';
export { ProductCategoriesPresenter } from './categories/product-categories.presenter';
export {
  GRAPH_VIEWS,
  ProductCategoriesScope,
  RELATION_LABELS,
  type CategoryGraph,
  type CategoryItem,
  type GraphConcept,
  type GraphRelation,
  type GraphView,
  type RelationItem,
  type RelationKind,
} from './categories/product-categories.scope';
