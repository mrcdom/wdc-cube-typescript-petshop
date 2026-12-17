/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/categories` (subject `catalog`; see `catalog.module.ts`).
 */
import { Controller, Get, Put } from '@nestjs/common';
import { CategoryQuery, CategoryUpdate } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('categories')
export class CategoriesController {
  @Get()
  @Action(CategoryQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CategoryQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Put()
  @Action(CategoryUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CategoryUpdate(), input);
    return replyOf(action, await action.run(session));
  }
}
