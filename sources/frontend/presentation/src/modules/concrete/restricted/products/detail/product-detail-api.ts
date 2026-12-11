/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Acesso à API da ficha do produto: ler, incluir ou alterar, excluir e o endereço da imagem.
 */
import { apiSession } from '../../../../../infra/index';
import { ProductCreate, ProductDelete, ProductGet, ProductImageGet, ProductUpdate } from 'petshop-shared-api';
import type { ProductDetail, ProductDraft } from '../products.types';

/** O produto completo (com o estoque por unidade). */
export async function fetchProduct(id: number): Promise<ProductDetail> {
  return (await new ProductGet().id(id).run(apiSession())).product;
}

/** Inclui (sem `id`) ou altera o produto; devolve o id e o SKU gravados. */
export async function saveProduct(id: number | undefined, draft: ProductDraft): Promise<{ id: number; sku: string }> {
  const { product } =
    id === undefined ? await new ProductCreate().fields(draft).run(apiSession()) : await new ProductUpdate().id(id).fields(draft).run(apiSession());
  return product;
}

/** Exclui o produto; com vendas, ele só é desativado (`deactivated`). */
export async function deleteProduct(id: number): Promise<{ deactivated: boolean }> {
  return new ProductDelete().id(id).run(apiSession());
}

/** O endereço da imagem do produto. */
export function productImageUrl(id: number): string {
  return new ProductImageGet().id(id).url(apiSession());
}
