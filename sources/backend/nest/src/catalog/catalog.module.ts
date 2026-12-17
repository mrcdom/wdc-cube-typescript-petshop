/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Products, categories and tags (subject `catalog`). One controller per prefix; each method hands the request
 * (`@Input`) to the action's implementation in the core (`implement`), which returns its Outcome as the response.
 */
import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { CategoriesController } from './categories.controller';
import { TagsController } from './tags.controller';

@Module({ controllers: [ProductsController, CategoriesController, TagsController] })
export class CatalogModule {}
