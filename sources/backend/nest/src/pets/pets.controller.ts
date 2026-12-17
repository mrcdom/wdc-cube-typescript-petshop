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
  PetFacetsGet,
  PetGet,
  PetPhotoCreate,
  PetQuery,
  PetUpdate,
  VaccineQuery,
  VaccineReplace,
} from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('pets')
export class PetsController {
  @Get()
  @Action(PetQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PetQuery(), input);
    return replyOf(action, await action.run(session));
  }

  // the fixed paths before `:id`
  @Get('facets')
  @Action(PetFacetsGet)
  async facets(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PetFacetsGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(PetGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PetGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Post()
  @Action(PetCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PetCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':id')
  @Action(PetUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PetUpdate(), input);
    return replyOf(action, await action.run(session));
  }

  @Delete(':id')
  @Action(PetDelete)
  async remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PetDelete(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id/vaccines')
  @Action(VaccineQuery)
  async vaccines(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new VaccineQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':id/vaccines')
  @Action(VaccineReplace)
  async saveVaccines(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new VaccineReplace(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id/medical-notes')
  @Action(MedicalNoteQuery)
  async notes(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new MedicalNoteQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Post(':id/medical-notes')
  @Action(MedicalNoteCreate)
  async addNote(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new MedicalNoteCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Post(':id/photos')
  @Action(PetPhotoCreate)
  async photos(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PetPhotoCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id/pedigree')
  @Action(PedigreeGet)
  async pedigree(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PedigreeGet(), input);
    return replyOf(action, await action.run(session));
  }
}
