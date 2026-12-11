/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Catalog: categories (60, in 3 levels, with the ontology model), suppliers (80), products
 * (5,000), stock per unit, purchase orders and stock movements.
 */
export { generateCategories, stripLeaf, type CategorySeed } from './categories';
export { generateOrders } from './orders';
export { generateProducts, popularity, PRODUCT_COUNT } from './products';
export { generateStock } from './stock';
export { generateSuppliers, SUPPLIER_COUNT } from './suppliers';
export { TAG_LABELS } from './tags';
