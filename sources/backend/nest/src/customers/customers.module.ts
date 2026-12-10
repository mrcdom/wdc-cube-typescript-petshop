/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tutores e CEP (assunto `customers`). Um controlador por prefixo; cada método instancia o Resource do núcleo com
 * as dependências, passa caminho, consulta e corpo pela forma fluente da ação e devolve o Outcome como resposta
 * (`execute`). Os perfis vêm da ação (`@Action`); as regras e a validação, do Resource.
 */
import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller';
import { CepController } from './cep.controller';

@Module({ controllers: [CustomersController, CepController] })
export class CustomersModule {}
