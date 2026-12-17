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
  MedicalNoteCreateImpl,
  MedicalNoteQueryImpl,
  PedigreeGetImpl,
  PetCreateImpl,
  PetDeleteImpl,
  PetGetImpl,
  PetPhotoCreateImpl,
  PetQueryImpl,
  PetUpdateImpl,
  VaccineQueryImpl,
  VaccineReplaceImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('pets')
export class PetsController {
  @Get()
  @Action(PetQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PetQueryImpl(), session, input);
  }

  @Get(':id')
  @Action(PetGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PetGetImpl(), session, input);
  }

  @Post()
  @Action(PetCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PetCreateImpl(), session, input);
  }

  @Put(':id')
  @Action(PetUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PetUpdateImpl(), session, input);
  }

  @Delete(':id')
  @Action(PetDelete)
  remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PetDeleteImpl(), session, input);
  }

  @Get(':id/vaccines')
  @Action(VaccineQuery)
  vaccines(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new VaccineQueryImpl(), session, input);
  }

  @Put(':id/vaccines')
  @Action(VaccineReplace)
  saveVaccines(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new VaccineReplaceImpl(), session, input);
  }

  @Get(':id/medical-notes')
  @Action(MedicalNoteQuery)
  notes(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new MedicalNoteQueryImpl(), session, input);
  }

  @Post(':id/medical-notes')
  @Action(MedicalNoteCreate)
  addNote(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new MedicalNoteCreateImpl(), session, input);
  }

  @Post(':id/photos')
  @Action(PetPhotoCreate)
  photos(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PetPhotoCreateImpl(), session, input);
  }

  @Get(':id/pedigree')
  @Action(PedigreeGet)
  pedigree(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PedigreeGetImpl(), session, input);
  }
}
