/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What several resources read, over the repositories (`ctx.repo`): per subject, the projections (`xxxRowProjection`:
 * the fields a row or record reads, relations included), the bean → DTO conversions (`xxxOf`, `xxxRowOf`), the DTO →
 * bean ones for the writes (`xxxBeanOf`) and the small lookups several subjects share (names by id, a unit, the
 * services); plus the per-version cache (`memo`). The row shapes (`XxxRow`) are in the API types
 * (`petshop-shared-api`).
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
