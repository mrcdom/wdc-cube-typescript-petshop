/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/tags` (subject `catalog`; see `catalog.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { TagQuery } from 'petshop-shared-api';
import { TagQueryImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('tags')
export class TagsController {
  @Get()
  @Action(TagQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new TagQueryImpl(), session, input);
  }
}
