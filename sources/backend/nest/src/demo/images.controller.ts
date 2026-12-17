/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/img` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { AvatarImageGet, BannerImageGet, CustomerImageGet, PetImageGet, ProductImageGet, UnitLogoGet } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('img')
export class ImagesController {
  @Get('pet/:file')
  @Action(PetImageGet)
  async pet(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PetImageGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Get('product/:file')
  @Action(ProductImageGet)
  async product(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ProductImageGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Get('avatar/:file')
  @Action(AvatarImageGet)
  async avatar(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new AvatarImageGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Get('customer/:file')
  @Action(CustomerImageGet)
  async customer(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CustomerImageGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Get('banner/:file')
  @Action(BannerImageGet)
  async banner(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new BannerImageGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Get('unit/:file')
  @Action(UnitLogoGet)
  async unit(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new UnitLogoGet(), input);
    return replyOf(action, await action.run(session));
  }
}
