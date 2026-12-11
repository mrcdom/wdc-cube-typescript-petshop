/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `catalog` (resources `/products`, `/categories` and `/tags`): the product, the rows and the record the API
 * returns, what gets saved, the categories (the ontology), the tags, the import result and the subject's errors.
 */
import { restError, RestErrors } from '../rest_error';
import type { StockLevel, StockStatus } from '../stock/stock_types';

/** Product category (a tree, with the ontology model). */
export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  attributes: string[];
  relations: { kind: 'is_a' | 'compatible_with'; targetId: number }[];
}

/** Product. */
export interface Product {
  id: number;
  sku: string;
  ean: string;
  name: string;
  /** Kind and brand, without variant or size (the short name, for charts and clouds); hand-entered ones have none. */
  line?: string;
  categoryId: number;
  tags: string[];
  /** Cents. */
  price: number;
  /** Cents. */
  cost: number;
  supplierId: number;
  active: boolean;
}

/** Product as the list receives it: with category, supplier and the unit's stock. */
export interface ProductRow extends Product {
  categoryName: string;
  /** Path from the root to the product's category. */
  categoryPath: string[];
  supplierName: string;
  stock: number;
  minimum: number;
  stockStatus: StockStatus;
  /** Generated image, relative to the API base (`img/product/1.svg`). */
  imageUrl: string;
}

/** Stock of one unit, in the product record. */
export interface ProductLevel extends StockLevel {
  unitName: string;
  status: StockStatus;
}

/** Product in the record: the row and the stock of each unit. */
export interface ProductDetail extends ProductRow {
  levels: ProductLevel[];
}

/** Fields the record saves (creation and update). */
export interface ProductDraft {
  name: string;
  ean: string;
  categoryId: number;
  supplierId: number;
  tags: string[];
  /** Cents. */
  price: number;
  /** Cents. */
  cost: number;
  active: boolean;
}

/** Stock filters of the product list: `alert` = low or zero. */
export const STOCK_FILTERS = ['ok', 'low', 'out_of_stock', 'alert'] as const;

/** Stock filter of the product list: `alert` = low or zero. */
export type StockFilter = StockStatus | 'alert';

/** The product list's sortable fields. */
export const PRODUCT_SORT_FIELDS = ['id', 'sku', 'name', 'categoryName', 'price', 'cost', 'stock', 'supplierName', 'active'] as const;

/** Category with the product count (its own and its descendants'). */
export interface CategoryRow extends Category {
  productCount: number;
}

/** Tag with the name and the product count. */
export interface TagRow {
  tag: string;
  label: string;
  count: number;
}

/** Spreadsheet import result. */
export interface ImportResult {
  created: number;
  updated: number;
  errors: { line: number; message: string }[];
}

/** The subject's errors (generic field validation errors are `RestErrors.Validation`). */
export const CatalogErrors = {
  /** The product does not exist. */
  ProductNotFound: restError(404, 'not_found', 'catalog.product_not_found', 'product does not exist'),
  /** Malformed price range (`a..b`, with a ≤ b). */
  PriceRange: restError(400, 'bad_request', 'catalog.price_range', 'malformed price range'),
  /** The product's category does not exist. */
  CategoryMissing: restError(422, 'validation', 'catalog.category_missing', 'category does not exist'),
  /** The product's category has subcategories (products only on leaves). */
  CategoryNotLeaf: restError(422, 'validation', 'catalog.category_not_leaf', 'category is not a leaf'),
  /** EAN with a wrong check digit. */
  EanInvalid: restError(422, 'validation', 'catalog.ean_invalid', 'invalid EAN'),
  /** The EAN already belongs to another product. */
  EanTaken: restError(409, 'conflict', 'catalog.ean_taken', 'EAN of another product'),
  /** The product's supplier does not exist. */
  SupplierMissing: restError(422, 'validation', 'catalog.supplier_missing', 'supplier does not exist'),
  /** Tag out of format (lowercase letters, digits, `-` and `_`). */
  TagInvalid: restError(422, 'validation', 'catalog.tag_invalid', 'invalid tag'),
  /** The import upload has no file in the `file` field. */
  FileField: restError(400, 'bad_request', 'catalog.file_field', 'no file in the file field'),
  /** The spreadsheet is empty. */
  FileEmpty: restError(422, 'validation', 'catalog.file_empty', 'empty spreadsheet'),
  /** A required column is missing from the spreadsheet header. */
  ColumnMissing: restError(422, 'validation', 'catalog.column_missing', 'required column missing'),
  /** Repeated category ids in the model. */
  CategoryIdsRepeated: restError(422, 'validation', 'catalog.category_ids_repeated', 'repeated category ids'),
  /** The parent category is not in the model. */
  ParentMissing: restError(422, 'validation', 'catalog.parent_missing', 'parent category missing'),
  /** The target of a relation is not in the model. */
  RelationMissing: restError(422, 'validation', 'catalog.relation_missing', 'relation target missing'),
  /** Cycle in the category tree. */
  Cycle: restError(422, 'validation', 'catalog.cycle', 'cycle in the tree'),
  /** The model removes a category that has products. */
  CategoryInUse: restError(409, 'conflict', 'catalog.category_in_use', 'category with products'),
  /** Invalid field: generic. */
  Invalid: RestErrors.Validation,
} as const;
