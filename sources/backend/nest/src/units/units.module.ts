/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Unidades e usuários (assunto `units`, Configurações). Um controlador por recurso do assunto; cada método
 * instancia o Resource do núcleo com as dependências, passa caminho e corpo pela forma fluente da ação e devolve o
 * Outcome como resposta (`execute`). Os perfis vêm da ação (`@Action`); as regras e a validação, do Resource.
 */
import { Module } from '@nestjs/common';
import { UnitsController } from './units.controller';
import { UsersController } from './users.controller';

@Module({ controllers: [UnitsController, UsersController] })
export class UnitsModule {}
