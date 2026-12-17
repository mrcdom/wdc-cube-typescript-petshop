/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/products` (subject `catalog`; see `catalog.module.ts`).
 */
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
import { ProductCreate, ProductDelete, ProductGet, ProductImport, ProductQuery, ProductUpdate } from 'petshop-shared-api';
import {
  ProductCreateImpl,
  ProductDeleteImpl,
  ProductGetImpl,
  ProductImportImpl,
  ProductQueryImpl,
  ProductUpdateImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('products')
export class ProductsController {
  @Get()
  @Action(ProductQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ProductQueryImpl(), session, input);
  }

  @Post('import')
  @Action(ProductImport)
  import(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ProductImportImpl(), session, input);
  }

  @Get(':id')
  @Action(ProductGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ProductGetImpl(), session, input);
  }

  @Post()
  @Action(ProductCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ProductCreateImpl(), session, input);
  }

  @Put(':id')
  @Action(ProductUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ProductUpdateImpl(), session, input);
  }

  @Delete(':id')
  @Action(ProductDelete)
  remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ProductDeleteImpl(), session, input);
  }
}
