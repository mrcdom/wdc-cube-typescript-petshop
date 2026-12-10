/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/sessao`: entrar, consultar a sessão do token, sair e pedir recuperação de senha. As regras são as do núcleo
 * (`sessionService`); aqui ficam só o caminho, o estado HTTP e a sessão exigida ou não.
 */
import { Body, Controller, Delete, Get, Headers, HttpCode, Module, Post } from '@nestjs/common';
import type { Session } from 'petshop-contract';
import { sessionService, type Caller, type PetshopData } from 'petshop-core';
import { LenientBodyPipe } from '../pipes';
import { CurrentCaller, CurrentData } from '../request-context';
import { Public } from '../tokens';

@Controller('sessao')
export class SessionController {
  @Post()
  @Public()
  @HttpCode(200)
  login(@CurrentData() data: PetshopData, @Body(LenientBodyPipe) body: unknown): Promise<Session> {
    return sessionService.login(data, body);
  }

  @Get()
  current(@CurrentCaller() caller: Caller, @Headers('authorization') authorization = ''): Promise<Session> {
    return sessionService.sessionOf(caller, authorization.slice('Bearer '.length));
  }

  @Delete()
  @Public()
  @HttpCode(204)
  logout(): void {}

  @Post('recuperar')
  @Public()
  @HttpCode(204)
  recover(@Body(LenientBodyPipe) body: unknown): void {
    sessionService.recover(body);
  }
}

@Module({ controllers: [SessionController] })
export class SessionModule {}
