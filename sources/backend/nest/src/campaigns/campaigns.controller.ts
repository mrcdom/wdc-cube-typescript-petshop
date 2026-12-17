/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Campaigns (subject `campaigns`). Each method fills the action from the request (`filled`), runs it (its
 * listener: the implementation in the core) and returns its Outcome as the response (`replyOf`); the context (the
 * repo in the request context, the server) travels in the session. Profiles come from the action (`@Action`); rules and
 * validation, from the implementation.
 */
import { Controller, Delete, Get, Module, Post, Put } from '@nestjs/common';
import { CampaignAudience, CampaignCreate, CampaignDelete, CampaignGet, CampaignQuery, CampaignUpdate } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('campaigns')
export class CampaignsController {
  @Get()
  @Action(CampaignQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CampaignQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(CampaignGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CampaignGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Post()
  @Action(CampaignCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CampaignCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':id')
  @Action(CampaignUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CampaignUpdate(), input);
    return replyOf(action, await action.run(session));
  }

  @Delete(':id')
  @Action(CampaignDelete)
  async remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CampaignDelete(), input);
    return replyOf(action, await action.run(session));
  }

  @Post(':id/audience')
  @Action(CampaignAudience)
  async audience(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CampaignAudience(), input);
    return replyOf(action, await action.run(session));
  }
}

@Module({ controllers: [CampaignsController] })
export class CampaignsModule {}
