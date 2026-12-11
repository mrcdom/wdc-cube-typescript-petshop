/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Agenda e serviços (assunto `schedule`). Um controlador por prefixo; cada método instancia o Resource do núcleo
 * com as dependências, passa caminho, consulta e corpo pela forma fluente da ação e devolve o Outcome como resposta
 * (`execute`). Os perfis vêm da ação (`@Action`); as regras e a validação, do Resource. As rotas fixas vêm antes das
 * com parâmetro (`livres` antes de `:id`, `categories` e `precos` antes de `:id`).
 */
import { Module } from '@nestjs/common';
import { VisitsController } from './visits.controller';
import { ServicesController } from './services.controller';

@Module({ controllers: [VisitsController, ServicesController] })
export class ScheduleModule {}
