/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Access to the API of the product record: read, create or update, delete and the image address.
 */
import { apiSession } from '../../../../../infra/index';
import { ProductCreate, ProductDelete, ProductGet, ProductImageGet, ProductUpdate } from 'petshop-shared-api';
import type { ProductDetail, ProductDraft } from '../products.types';

/** The full product (with the stock per unit). */
export async function fetchProduct(id: number): Promise<ProductDetail> {
  return (await new ProductGet({ id }).run(apiSession())).product;
}

/** Creates (without `id`) or updates the product; returns the saved id and SKU. */
export async function saveProduct(id: number | undefined, draft: ProductDraft): Promise<{ id: number; sku: string }> {
  const { product } =
    id === undefined ? await new ProductCreate({ fields: draft }).run(apiSession()) : await new ProductUpdate({ id, fields: draft }).run(apiSession());
  return product;
}

/** Deletes the product; with sales, it is only deactivated (`deactivated`). */
export async function deleteProduct(id: number): Promise<{ deactivated: boolean }> {
  return new ProductDelete({ id }).run(apiSession());
}

/** The product image address. */
export function productImageUrl(id: number): string {
  return new ProductImageGet().id(id).url(apiSession());
}
