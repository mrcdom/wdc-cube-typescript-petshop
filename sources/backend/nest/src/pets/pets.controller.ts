/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/pets` (subject `pets`; see `pets.module.ts`).
 */
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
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
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('pets')
export class PetsController {
  @Get()
  @Action(PetQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PetQueryResource(deps), session, input);
  }

  @Get(':id')
  @Action(PetGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PetGetResource(deps), session, input);
  }

  @Post()
  @Action(PetCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PetCreateResource(deps), session, input);
  }

  @Put(':id')
  @Action(PetUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PetUpdateResource(deps), session, input);
  }

  @Delete(':id')
  @Action(PetDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PetDeleteResource(deps), session, input);
  }

  @Get(':id/vaccines')
  @Action(VaccineQuery)
  vaccines(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new VaccineQueryResource(deps), session, input);
  }

  @Put(':id/vaccines')
  @Action(VaccineReplace)
  saveVaccines(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new VaccineReplaceResource(deps), session, input);
  }

  @Get(':id/medical-notes')
  @Action(MedicalNoteQuery)
  notes(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new MedicalNoteQueryResource(deps), session, input);
  }

  @Post(':id/medical-notes')
  @Action(MedicalNoteCreate)
  addNote(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new MedicalNoteCreateResource(deps), session, input);
  }

  @Post(':id/photos')
  @Action(PetPhotoCreate)
  photos(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PetPhotoCreateResource(deps), session, input);
  }

  @Get(':id/pedigree')
  @Action(PedigreeGet)
  pedigree(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PedigreeGetResource(deps), session, input);
  }
}
