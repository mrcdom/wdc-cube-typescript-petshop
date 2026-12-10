/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Pets (vacinas, prontuário, fotos, genealogia), espécies e raças (assunto `pets`). Um controlador por prefixo. As
 * fotos chegam em `@Body()` já como `FormData` (o middleware o lê dos bytes), como no worker.
 */
import { Module } from '@nestjs/common';
import { PetsController } from './pets.controller';
import { SpeciesController } from './species.controller';
import { BreedsController } from './breeds.controller';

@Module({ controllers: [PetsController, SpeciesController, BreedsController] })
export class PetsModule {}
