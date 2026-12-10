/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Unidades e usuários (Configurações). Os controladores declaram as rotas e os perfis; as regras são as do núcleo
 * (`unitService`), as mesmas que o roteador neutro do worker chama.
 */
import { Body, Controller, Delete, Get, HttpCode, Module, Param, Post, Put } from '@nestjs/common';
import type { Unit, User } from 'petshop-contract';
import { unitService, type Body as JsonBody, type Caller } from 'petshop-core';
import { IdPipe, ObjectBodyPipe } from '../pipes';
import { CurrentCaller } from '../request-context';
import { Profiles } from '../tokens';

const P = unitService.UNIT_PROFILES;

@Controller('unidades')
export class UnitsController {
  @Get()
  list(@CurrentCaller() caller: Caller): Promise<Unit[]> {
    return unitService.listUnits(caller);
  }

  @Get(':id')
  get(@CurrentCaller() caller: Caller, @Param('id', IdPipe) id: number): Promise<Unit> {
    return unitService.getUnit(caller, id);
  }

  @Put(':id')
  @Profiles(...P.updateUnit)
  update(@CurrentCaller() caller: Caller, @Param('id', IdPipe) id: number, @Body(ObjectBodyPipe) body: JsonBody): Promise<Unit> {
    return unitService.updateUnit(caller, id, body);
  }
}

@Controller('usuarios')
export class UsersController {
  @Get()
  list(@CurrentCaller() caller: Caller): Promise<User[]> {
    return unitService.listUsers(caller);
  }

  @Get(':id')
  get(@CurrentCaller() caller: Caller, @Param('id', IdPipe) id: number): Promise<User> {
    return unitService.getUser(caller, id);
  }

  @Post()
  @Profiles(...P.createUser)
  @HttpCode(201)
  create(@CurrentCaller() caller: Caller, @Body(ObjectBodyPipe) body: JsonBody): Promise<User> {
    return unitService.createUser(caller, body);
  }

  @Put(':id')
  update(@CurrentCaller() caller: Caller, @Param('id', IdPipe) id: number, @Body(ObjectBodyPipe) body: JsonBody): Promise<User> {
    return unitService.updateUser(caller, id, body);
  }

  @Delete(':id')
  @Profiles(...P.deleteUser)
  @HttpCode(204)
  remove(@CurrentCaller() caller: Caller, @Param('id', IdPipe) id: number): Promise<void> {
    return unitService.deleteUser(caller, id);
  }
}

@Module({ controllers: [UnitsController, UsersController] })
export class UnitsModule {}
