/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Campaigns (subject `campaigns`). Each method instantiates the core Resource with the dependencies, passes path,
 * query and body through the action's fluent form and returns the Outcome as the response (`execute`). Profiles
 * come from the action (`@Action`); rules and validation, from the Resource.
 */
import { Body, Controller, Delete, Get, Module, Param, Post, Put, Query } from '@nestjs/common';
import { CampaignAudience, CampaignCreate, CampaignDelete, CampaignGet, CampaignQuery, CampaignUpdate, type CampaignStatus } from 'petshop-shared-api';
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
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';

@Controller('campaigns')
export class CampaignsController {
  @Get()
  @Action(CampaignQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query('status') status: string | undefined): Promise<Response> {
    // the status goes as it came (the Resource checks the choice)
    return execute(new CampaignQueryResource(deps).status(status as CampaignStatus | undefined), session);
  }

  @Get(':id')
  @Action(CampaignGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new CampaignGetResource(deps).id(id), session);
  }

  @Post()
  @Action(CampaignCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new CampaignCreateResource(deps).fields(body as CampaignCreate.Fields), session);
  }

  @Put(':id')
  @Action(CampaignUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new CampaignUpdateResource(deps).id(id).fields(body as CampaignUpdate.Fields), session);
  }

  @Delete(':id')
  @Action(CampaignDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new CampaignDeleteResource(deps).id(id), session);
  }

  @Post(':id/audience')
  @Action(CampaignAudience)
  audience(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new CampaignAudienceResource(deps).id(id).fields(body as CampaignAudience.Fields), session);
  }
}

@Module({ controllers: [CampaignsController] })
export class CampaignsModule {}
