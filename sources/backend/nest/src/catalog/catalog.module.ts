/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Products, categories and tags (subject `catalog`). One controller per prefix; each method instantiates the core
 * Resource, fills its fields from the request (`@Input`) and returns the Outcome as the response (`execute`).
 */
import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { CategoriesController } from './categories.controller';
import { TagsController } from './tags.controller';

@Module({ controllers: [ProductsController, CategoriesController, TagsController] })
export class CatalogModule {}
