/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What several resources read, over the repositories (`ctx.repo`): per-version cache, rows with joined names
 * (customer, breed, professional...) and the customer situation. Same names and same results as `shared.ts` (the
 * legacy version over `Store`), but asynchronous and valid on any backend. The row shapes (`XxxRow`) are in the API
 * types (`petshop-shared-api`).
 *
 * Translatable texts (species, service, category names...) come out in the language of the `data` context.
 *
 * Each subject in its own file; this index only re-exports.
 */
export * from './memo';
export * from './user_name';
export * from './user_rows';
export * from './customer_rows';
export * from './pet_rows';
export * from './unit_rows';
export * from './service_rows';
export * from './visit_rows';
export * from './category_rows';
export * from './product_rows';
export * from './stock_rows';
export * from './sale_rows';
export * from './supplier_rows';
export * from './purchase_order_rows';
