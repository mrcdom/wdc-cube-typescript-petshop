/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/tags` (subject `catalog`; see `catalog.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { TagQuery } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('tags')
export class TagsController {
  @Get()
  @Action(TagQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new TagQuery(), input);
    return replyOf(action, await action.run(session));
  }
}
