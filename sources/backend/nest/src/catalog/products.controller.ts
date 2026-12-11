/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/products` (subject `catalog`; see `catalog.module.ts`).
 */
import { Body, Controller, Delete, Get, Param, Post, Put, Query, Req } from '@nestjs/common';
import { ProductCreate, ProductDelete, ProductGet, ProductImport, ProductQuery, ProductUpdate } from 'petshop-shared-api';
import {
  ProductCreateResource,
  ProductDeleteResource,
  ProductGetResource,
  ProductImportResource,
  ProductQueryResource,
  ProductUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';
import { IdPipe } from '../pipes';
import type { PetshopRequest } from '../request-context.middleware';

@Controller('products')
export class ProductsController {
  @Get()
  @Action(ProductQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new ProductQueryResource(deps), query), session);
  }

  @Post('import')
  @Action(ProductImport)
  import(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown, @Req() req: PetshopRequest): Promise<Response> {
    const resource = new ProductImportResource(deps);
    // multipart: the `FormData`; JSON text (the actions client, `csv(...)`): the text; otherwise, the body as it came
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
