/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/pets` (subject `pets`; see `pets.module.ts`).
 */
import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import {
  MedicalNoteCreate,
  MedicalNoteQuery,
  PedigreeGet,
  PetCreate,
  PetDelete,
  PetGet,
  PetPhotoCreate,
  PetQuery,
  PetUpdate,
  VaccineQuery,
  VaccineReplace,
} from 'petshop-shared-api';
import {
  MedicalNoteCreateResource,
  MedicalNoteQueryResource,
  PedigreeGetResource,
  PetCreateResource,
  PetDeleteResource,
  PetGetResource,
  PetPhotoCreateResource,
  PetQueryResource,
  PetUpdateResource,
  VaccineQueryResource,
  VaccineReplaceResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';
import { IdPipe } from '../pipes';

@Controller('pets')
export class PetsController {
  @Get()
  @Action(PetQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new PetQueryResource(deps), query), session);
  }

  @Get(':id')
  @Action(PetGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new PetGetResource(deps).id(id), session);
  }

  @Post()
  @Action(PetCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new PetCreateResource(deps).fields(body as PetCreate.Fields), session);
  }

  @Put(':id')
  @Action(PetUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new PetUpdateResource(deps).id(id).fields(body as PetUpdate.Fields), session);
  }

  @Delete(':id')
  @Action(PetDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new PetDeleteResource(deps).id(id), session);
  }

  @Get(':id/vaccines')
  @Action(VaccineQuery)
  vaccines(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new VaccineQueryResource(deps).id(id), session);
  }

  @Put(':id/vaccines')
  @Action(VaccineReplace)
  saveVaccines(
    @CurrentSession() session: ServerSession,
    @Deps() deps: ResourceDeps,
    @Param('id', IdPipe) id: number,
    @Body() body: unknown,
  ): Promise<Response> {
    return execute(new VaccineReplaceResource(deps).id(id).vaccines(body as VaccineReplace.Fields), session);
  }

  @Get(':id/medical-notes')
  @Action(MedicalNoteQuery)
  notes(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new MedicalNoteQueryResource(deps).id(id), session);
  }

  @Post(':id/medical-notes')
  @Action(MedicalNoteCreate)
  addNote(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id') id: string, @Body() body: unknown): Promise<Response> {
    // the id goes as it came and the Resource checks it: the profile (403) comes before the pet (404), as it always has
    const resource = new MedicalNoteCreateResource(deps).fields(body as MedicalNoteCreate.Fields);
    resource.pathParams['id'] = id;
    return execute(resource, session);
  }

  @Post(':id/photos')
  @Action(PetPhotoCreate)
  photos(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new PetPhotoCreateResource(deps).id(id).form(body as FormData), session);
  }

  @Get(':id/pedigree')
  @Action(PedigreeGet)
  pedigree(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new PedigreeGetResource(deps).id(id), session);
  }
}
