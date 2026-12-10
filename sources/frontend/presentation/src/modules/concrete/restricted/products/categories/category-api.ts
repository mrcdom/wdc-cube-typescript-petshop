/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Acesso à API do modelo de categorias: ler (com a contagem de produtos) e gravar o modelo inteiro.
 */
import type { Category } from '../../../../../domain/index';
import { apiSession } from '../../../../../infra/index';
import { CategoryQuery, CategoryUpdate } from 'petshop-shared-api';
import type { CategoryRow } from '../products.types';

/** As categorias, com a contagem de produtos. */
export async function fetchCategories(): Promise<CategoryRow[]> {
  return (await new CategoryQuery().run(apiSession())).categories;
}

/** Grava o modelo inteiro. */
export async function saveCategories(model: Category[]): Promise<void> {
  await new CategoryUpdate().categories(model).run(apiSession());
}
