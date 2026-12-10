/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Pets (vacinas, prontuário, fotos, genealogia), espécies e raças (assunto `pets`). Um controlador por prefixo. As
 * fotos chegam em `@Body()` já como `FormData` (o middleware o lê dos bytes), como no worker.
 */
import { Body, Controller, Delete, Get, Module, Param, Post, Put, Query } from '@nestjs/common';
import {
  BreedQuery,
  MedicalNoteCreate,
  MedicalNoteQuery,
  PedigreeGet,
  PetCreate,
  PetDelete,
  PetGet,
  PetPhotoCreate,
  PetQuery,
  PetUpdate,
  SpeciesQuery,
  VaccineQuery,
  VaccineReplace,
} from 'petshop-api';
import {
  BreedQueryResource,
  MedicalNoteCreateResource,
  MedicalNoteQueryResource,
  PedigreeGetResource,
  PetCreateResource,
  PetDeleteResource,
  PetGetResource,
  PetPhotoCreateResource,
  PetQueryResource,
  PetUpdateResource,
  SpeciesQueryResource,
  VaccineQueryResource,
  VaccineReplaceResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-core';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { withQuery } from '../customers/customers.controller';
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

  @Get(':id/vacinas')
  @Action(VaccineQuery)
  vaccines(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new VaccineQueryResource(deps).id(id), session);
  }

  @Put(':id/vacinas')
  @Action(VaccineReplace)
  saveVaccines(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new VaccineReplaceResource(deps).id(id).vaccines(body as VaccineReplace.Fields), session);
  }

  @Get(':id/prontuario')
  @Action(MedicalNoteQuery)
  notes(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new MedicalNoteQueryResource(deps).id(id), session);
  }

  @Post(':id/prontuario')
  @Action(MedicalNoteCreate)
  addNote(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id') id: string, @Body() body: unknown): Promise<Response> {
    // o id vai como veio e o Resource o confere: o perfil (403) vem antes do pet (404), como sempre foi
    const resource = new MedicalNoteCreateResource(deps).fields(body as MedicalNoteCreate.Fields);
    resource.pathParams['id'] = id;
    return execute(resource, session);
  }

  @Post(':id/fotos')
  @Action(PetPhotoCreate)
  photos(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new PetPhotoCreateResource(deps).id(id).form(body as FormData), session);
  }

  @Get(':id/genealogia')
  @Action(PedigreeGet)
  pedigree(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new PedigreeGetResource(deps).id(id), session);
  }
}

@Controller('especies')
export class SpeciesController {
  @Get()
  @Action(SpeciesQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new SpeciesQueryResource(deps), session);
  }
}

@Controller('racas')
export class BreedsController {
  @Get()
  @Action(BreedQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new BreedQueryResource(deps), query), session);
  }
}

@Module({ controllers: [PetsController, SpeciesController, BreedsController] })
export class PetsModule {}
