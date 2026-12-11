/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/products` (subject `catalog`; see `catalog.module.ts`).
 */
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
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
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('products')
export class ProductsController {
  @Get()
  @Action(ProductQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ProductQueryResource(deps), session, input);
  }

  @Post('import')
  @Action(ProductImport)
  import(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ProductImportResource(deps), session, input);
  }

  @Get(':id')
  @Action(ProductGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ProductGetResource(deps), session, input);
  }

  @Post()
  @Action(ProductCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ProductCreateResource(deps), session, input);
  }

  @Put(':id')
  @Action(ProductUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ProductUpdateResource(deps), session, input);
  }

  @Delete(':id')
  @Action(ProductDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ProductDeleteResource(deps), session, input);
  }
}
