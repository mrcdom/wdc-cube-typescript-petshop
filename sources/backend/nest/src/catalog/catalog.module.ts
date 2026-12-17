/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Products, categories and tags (subject `catalog`). One controller per prefix; each method fills the action
 * from the request (`filled`), runs it (its listener: the implementation in the core) and returns its Outcome as the
 * response (`replyOf`).
 */
import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { CategoriesController } from './categories.controller';
import { TagsController } from './tags.controller';

@Module({ controllers: [ProductsController, CategoriesController, TagsController] })
export class CatalogModule {}
