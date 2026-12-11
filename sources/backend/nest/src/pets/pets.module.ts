/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pets (vaccines, medical notes, photos, pedigree), species and breeds (subject `pets`). One controller per prefix.
 * Photos arrive in `@Body()` already as `FormData` (the middleware reads it from the bytes), as in the worker.
 */
import { Module } from '@nestjs/common';
import { PetsController } from './pets.controller';
import { SpeciesController } from './species.controller';
import { BreedsController } from './breeds.controller';

@Module({ controllers: [PetsController, SpeciesController, BreedsController] })
export class PetsModule {}
