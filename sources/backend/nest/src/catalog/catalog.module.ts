/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Produtos, categorias e tags (assunto `catalog`). Um controlador por prefixo; cada método instancia o Resource do
 * núcleo, passa caminho, consulta e corpo pela ação e devolve o Outcome como resposta (`execute`).
 */
import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { CategoriesController } from './categories.controller';
import { TagsController } from './tags.controller';

@Module({ controllers: [ProductsController, CategoriesController, TagsController] })
export class CatalogModule {}
