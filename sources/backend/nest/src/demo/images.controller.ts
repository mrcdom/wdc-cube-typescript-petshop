/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/img` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { AvatarImageGet, BannerImageGet, CustomerImageGet, PetImageGet, ProductImageGet, UnitLogoGet } from 'petshop-shared-api';
import {
  AvatarImageGetImpl,
  BannerImageGetImpl,
  CustomerImageGetImpl,
  PetImageGetImpl,
  ProductImageGetImpl,
  UnitLogoGetImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('img')
export class ImagesController {
  @Get('pet/:file')
  @Action(PetImageGet)
  pet(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PetImageGetImpl(), session, input);
  }

  @Get('product/:file')
  @Action(ProductImageGet)
  product(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ProductImageGetImpl(), session, input);
  }

  @Get('avatar/:file')
  @Action(AvatarImageGet)
  avatar(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new AvatarImageGetImpl(), session, input);
  }

  @Get('customer/:file')
  @Action(CustomerImageGet)
  customer(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CustomerImageGetImpl(), session, input);
  }

  @Get('banner/:file')
  @Action(BannerImageGet)
  banner(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new BannerImageGetImpl(), session, input);
  }

  @Get('unit/:file')
  @Action(UnitLogoGet)
  unit(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new UnitLogoGetImpl(), session, input);
  }
}
