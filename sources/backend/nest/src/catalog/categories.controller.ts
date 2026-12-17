/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/categories` (subject `catalog`; see `catalog.module.ts`).
 */
import { Controller, Get, Put } from '@nestjs/common';
import { CategoryQuery, CategoryUpdate } from 'petshop-shared-api';
import { CategoryQueryImpl, CategoryUpdateImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('categories')
export class CategoriesController {
  @Get()
  @Action(CategoryQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CategoryQueryImpl(), session, input);
  }

  @Put()
  @Action(CategoryUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CategoryUpdateImpl(), session, input);
  }
}
