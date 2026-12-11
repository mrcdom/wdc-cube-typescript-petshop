/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Access to the API of the category model: read (with the product count) and save the whole model.
 */
import type { Category } from '../../../../../domain/index';
import { apiSession } from '../../../../../infra/index';
import { CategoryQuery, CategoryUpdate } from 'petshop-shared-api';
import type { CategoryRow } from '../products.types';

/** The categories, with the product count. */
export async function fetchCategories(): Promise<CategoryRow[]> {
  return (await new CategoryQuery().run(apiSession())).categories;
}

/** Saves the whole model. */
export async function saveCategories(model: Category[]): Promise<void> {
  await new CategoryUpdate({ categories: model }).run(apiSession());
}
