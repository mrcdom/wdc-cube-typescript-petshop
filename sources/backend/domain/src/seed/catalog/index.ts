/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Catálogo: categorias (60, em 3 níveis, com o modelo da ontologia), fornecedores (80), produtos
 * (5.000), estoque por unidade, pedidos de compra e movimentos de estoque.
 */
export { generateCategories, stripLeaf, type CategorySeed } from './categories';
export { generateOrders } from './orders';
export { generateProducts, popularity, PRODUCT_COUNT } from './products';
export { generateStock } from './stock';
export { generateSuppliers, SUPPLIER_COUNT } from './suppliers';
export { TAG_LABELS } from './tags';
