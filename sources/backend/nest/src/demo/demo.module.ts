/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `demo`: imagens geradas (`/img`), andamento das tarefas lentas (`/tarefas`) e os controles da
 * demonstração (`/_demo`). Rota pública e simulação vêm da ação (`@Action`); a validação, do Resource.
 */
import { Module } from '@nestjs/common';
import { ImagesController } from './images.controller';
import { TasksController } from './tasks.controller';
import { DemoController } from './demo.controller';

@Module({ controllers: [ImagesController, TasksController, DemoController] })
export class DemoModule {}
