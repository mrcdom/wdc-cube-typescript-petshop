/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Campaigns (subject `campaigns`). Each method hands the request (`@Input`) to the action's implementation in the core,
 * which fills a new action from it and returns its Outcome as the response (`implement`); the context (the repo in
 * the request context, the server) travels in the session. Profiles come from the action (`@Action`); rules and
 * validation, from the implementation.
 */
import { Controller, Delete, Get, Module, Post, Put } from '@nestjs/common';
import { CampaignAudience, CampaignCreate, CampaignDelete, CampaignGet, CampaignQuery, CampaignUpdate } from 'petshop-shared-api';
import {
  CampaignAudienceImpl,
  CampaignCreateImpl,
  CampaignDeleteImpl,
  CampaignGetImpl,
  CampaignQueryImpl,
  CampaignUpdateImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('campaigns')
export class CampaignsController {
  @Get()
  @Action(CampaignQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CampaignQueryImpl(), session, input);
  }

  @Get(':id')
  @Action(CampaignGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CampaignGetImpl(), session, input);
  }

  @Post()
  @Action(CampaignCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CampaignCreateImpl(), session, input);
  }

  @Put(':id')
  @Action(CampaignUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CampaignUpdateImpl(), session, input);
  }

  @Delete(':id')
  @Action(CampaignDelete)
  remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CampaignDeleteImpl(), session, input);
  }

  @Post(':id/audience')
  @Action(CampaignAudience)
  audience(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CampaignAudienceImpl(), session, input);
  }
}

@Module({ controllers: [CampaignsController] })
export class CampaignsModule {}
