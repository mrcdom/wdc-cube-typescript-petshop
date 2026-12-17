/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/products` (subject `catalog`; see `catalog.module.ts`).
 */
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
import { ProductCreate, ProductDelete, ProductFacetsGet, ProductGet, ProductImport, ProductQuery, ProductSuggest, ProductUpdate } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('products')
export class ProductsController {
  @Get()
  @Action(ProductQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ProductQuery(), input);
    return replyOf(action, await action.run(session));
  }

  // the fixed paths before `:id`
  @Get('facets')
  @Action(ProductFacetsGet)
  async facets(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ProductFacetsGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Get('suggest')
  @Action(ProductSuggest)
  async suggest(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ProductSuggest(), input);
    return replyOf(action, await action.run(session));
  }

  @Post('import')
  @Action(ProductImport)
  async import(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ProductImport(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(ProductGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ProductGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Post()
  @Action(ProductCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ProductCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':id')
  @Action(ProductUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ProductUpdate(), input);
    return replyOf(action, await action.run(session));
  }

  @Delete(':id')
  @Action(ProductDelete)
  async remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ProductDelete(), input);
    return replyOf(action, await action.run(session));
  }
}
