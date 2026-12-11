/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `catalog` (recursos `/products`, `/categories` e `/tags`): o produto, as linhas e a ficha que a API
 * devolve, o que se grava, as categorias (a ontologia), as tags, o resultado da importação e os erros do assunto.
 */
import { restError, RestErrors } from '../rest_error';
import type { StockLevel, StockStatus } from '../stock/stock_types';

/** Categoria de produto (árvore, com o modelo da ontologia). */
export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  attributes: string[];
  relations: { kind: 'is_a' | 'compatible_with'; targetId: number }[];
}

/** Produto. */
export interface Product {
  id: number;
  sku: string;
  ean: string;
  name: string;
  /** Tipo e marca, sem variante nem tamanho (o nome curto, para gráficos e nuvens); os cadastrados à mão não têm. */
  line?: string;
  categoryId: number;
  tags: string[];
  /** Centavos. */
  price: number;
  /** Centavos. */
  cost: number;
  supplierId: number;
  active: boolean;
}

/** Produto como a lista o recebe: com categoria, fornecedor e estoque da unidade. */
export interface ProductRow extends Product {
  categoryName: string;
  /** Caminho da raiz até a categoria do produto. */
  categoryPath: string[];
  supplierName: string;
  stock: number;
  minimum: number;
  stockStatus: StockStatus;
  /** Imagem gerada, relativa à base da API (`img/product/1.svg`). */
  imageUrl: string;
}

/** Estoque de uma unidade, na ficha do produto. */
export interface ProductLevel extends StockLevel {
  unitName: string;
  status: StockStatus;
}

/** Produto na ficha: a linha e o estoque de cada unidade. */
export interface ProductDetail extends ProductRow {
  levels: ProductLevel[];
}

/** Campos que a ficha grava (inclusão e alteração). */
export interface ProductDraft {
  name: string;
  ean: string;
  categoryId: number;
  supplierId: number;
  tags: string[];
  /** Centavos. */
  price: number;
  /** Centavos. */
  cost: number;
  active: boolean;
}

/** Filtro de estoque da lista de produtos: `alert` = baixo ou zerado. */
export type StockFilter = StockStatus | 'alert';

/** Categoria com a contagem de produtos (dela e das descendentes). */
export interface CategoryRow extends Category {
  productCount: number;
}

/** Tag com o nome e a contagem de produtos. */
export interface TagRow {
  tag: string;
  label: string;
  count: number;
}

/** Resultado da importação de planilha. */
export interface ImportResult {
  created: number;
  updated: number;
  errors: { line: number; message: string }[];
}

/** Erros do assunto (os de validação genérica de campo são `RestErrors.Validation`). */
export const CatalogErrors = {
  /** O produto não existe. */
  ProductNotFound: restError(404, 'not_found', 'catalog.product_not_found', 'produto inexistente'),
  /** Faixa de preço malformada (`a..b`, com a ≤ b). */
  PriceRange: restError(400, 'bad_request', 'catalog.price_range', 'faixa de preço malformada'),
  /** A categoria do produto não existe. */
  CategoryMissing: restError(422, 'validation', 'catalog.category_missing', 'categoria inexistente'),
  /** A categoria do produto tem subcategorias (produto só em folha). */
  CategoryNotLeaf: restError(422, 'validation', 'catalog.category_not_leaf', 'categoria não é folha'),
  /** EAN com dígito verificador errado. */
  EanInvalid: restError(422, 'validation', 'catalog.ean_invalid', 'EAN inválido'),
  /** O EAN já é de outro produto. */
  EanTaken: restError(409, 'conflict', 'catalog.ean_taken', 'EAN de outro produto'),
  /** O fornecedor do produto não existe. */
  SupplierMissing: restError(422, 'validation', 'catalog.supplier_missing', 'fornecedor inexistente'),
  /** Tag fora do formato (minúsculas, dígitos, `-` e `_`). */
  TagInvalid: restError(422, 'validation', 'catalog.tag_invalid', 'tag inválida'),
  /** O envio da importação não tem o arquivo no campo `file`. */
  FileField: restError(400, 'bad_request', 'catalog.file_field', 'sem arquivo no campo file'),
  /** A planilha está vazia. */
  FileEmpty: restError(422, 'validation', 'catalog.file_empty', 'planilha vazia'),
  /** Falta uma coluna obrigatória no cabeçalho da planilha. */
  ColumnMissing: restError(422, 'validation', 'catalog.column_missing', 'coluna obrigatória ausente'),
  /** Ids de categoria repetidos no modelo. */
  CategoryIdsRepeated: restError(422, 'validation', 'catalog.category_ids_repeated', 'ids de categoria repetidos'),
  /** A categoria pai não está no modelo. */
  ParentMissing: restError(422, 'validation', 'catalog.parent_missing', 'categoria pai ausente'),
  /** O destino de uma relação não está no modelo. */
  RelationMissing: restError(422, 'validation', 'catalog.relation_missing', 'destino de relação ausente'),
  /** Ciclo na árvore de categorias. */
  Cycle: restError(422, 'validation', 'catalog.cycle', 'ciclo na árvore'),
  /** O modelo tira uma categoria que tem produtos. */
  CategoryInUse: restError(409, 'conflict', 'catalog.category_in_use', 'categoria com produtos'),
  /** Campo inválido: genérico. */
  Invalid: RestErrors.Validation,
} as const;
