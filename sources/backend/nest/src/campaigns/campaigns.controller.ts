/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Campaigns (subject `campaigns`). Each method instantiates the core Resource with the dependencies, passes path,
 * query and body through the action's fluent form and returns the Outcome as the response (`execute`). Profiles
 * come from the action (`@Action`); rules and validation, from the Resource.
 */
import { Controller, Delete, Get, Module, Post, Put } from '@nestjs/common';
import { CampaignAudience, CampaignCreate, CampaignDelete, CampaignGet, CampaignQuery, CampaignUpdate } from 'petshop-shared-api';
import {
  CampaignAudienceResource,
  CampaignCreateResource,
  CampaignDeleteResource,
  CampaignGetResource,
  CampaignQueryResource,
  CampaignUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('campaigns')
export class CampaignsController {
  @Get()
  @Action(CampaignQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CampaignQueryResource(deps), session, input);
  }

  @Get(':id')
  @Action(CampaignGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CampaignGetResource(deps), session, input);
  }

  @Post()
  @Action(CampaignCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CampaignCreateResource(deps), session, input);
  }

  @Put(':id')
  @Action(CampaignUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CampaignUpdateResource(deps), session, input);
  }

  @Delete(':id')
  @Action(CampaignDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CampaignDeleteResource(deps), session, input);
  }

  @Post(':id/audience')
  @Action(CampaignAudience)
  audience(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CampaignAudienceResource(deps), session, input);
  }
}

@Module({ controllers: [CampaignsController] })
export class CampaignsModule {}
