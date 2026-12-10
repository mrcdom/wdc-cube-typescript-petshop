/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Produtos, categorias e tags (assunto `catalog`). Um controlador por prefixo; cada método instancia o Resource do
 * núcleo, passa caminho, consulta e corpo pela ação e devolve o Outcome como resposta (`execute`).
 */
import { Body, Controller, Delete, Get, Module, Param, Post, Put, Query, Req } from '@nestjs/common';
import { CategoryQuery, CategoryUpdate, ProductCreate, ProductDelete, ProductGet, ProductImport, ProductQuery, ProductUpdate, TagQuery } from 'petshop-api';
import {
  CategoryQueryResource,
  CategoryUpdateResource,
  ProductCreateResource,
  ProductDeleteResource,
  ProductGetResource,
  ProductImportResource,
  ProductQueryResource,
  ProductUpdateResource,
  TagQueryResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-core';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';
import type { PetshopRequest } from '../request-context.middleware';
import { withQuery } from './query';

@Controller('produtos')
export class ProductsController {
  @Get()
  @Action(ProductQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new ProductQueryResource(deps), query), session);
  }

  @Post('importar')
  @Action(ProductImport)
  import(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown, @Req() req: PetshopRequest): Promise<Response> {
    const resource = new ProductImportResource(deps);
    // multipart: o `FormData`; texto JSON (o cliente das ações, `csv(...)`): o texto; senão, o corpo como veio
    if (body instanceof FormData) resource.form(body);
    else resource.csv(typeof body === 'string' ? body : (req.rawBody?.toString('utf8') ?? ''));
    return execute(resource, session);
  }

  @Get(':id')
  @Action(ProductGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new ProductGetResource(deps).id(id), session);
  }

  @Post()
  @Action(ProductCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new ProductCreateResource(deps).fields(body as ProductCreate.Fields), session);
  }

  @Put(':id')
  @Action(ProductUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new ProductUpdateResource(deps).id(id).fields(body as ProductUpdate.Fields), session);
  }

  @Delete(':id')
  @Action(ProductDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new ProductDeleteResource(deps).id(id), session);
  }
}

@Controller('categorias')
export class CategoriesController {
  @Get()
  @Action(CategoryQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new CategoryQueryResource(deps), session);
  }

  @Put()
  @Action(CategoryUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    // o corpo vai como veio (o Resource confere que é uma lista)
    const resource = new CategoryUpdateResource(deps);
    resource.body = body;
    return execute(resource, session);
  }
}

@Controller('tags')
export class TagsController {
  @Get()
  @Action(TagQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new TagQueryResource(deps), session);
  }
}

@Module({ controllers: [ProductsController, CategoriesController, TagsController] })
export class CatalogModule {}
