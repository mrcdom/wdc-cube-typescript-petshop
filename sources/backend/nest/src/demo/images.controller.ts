/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/img` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { AvatarImageGet, BannerImageGet, CustomerImageGet, PetImageGet, ProductImageGet, UnitLogoGet } from 'petshop-shared-api';
import {
  AvatarImageGetResource,
  BannerImageGetResource,
  CustomerImageGetResource,
  PetImageGetResource,
  ProductImageGetResource,
  UnitLogoGetResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('img')
export class ImagesController {
  @Get('pet/:file')
  @Action(PetImageGet)
  pet(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PetImageGetResource(deps), session, input);
  }

  @Get('product/:file')
  @Action(ProductImageGet)
  product(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ProductImageGetResource(deps), session, input);
  }

  @Get('avatar/:file')
  @Action(AvatarImageGet)
  avatar(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new AvatarImageGetResource(deps), session, input);
  }

  @Get('customer/:file')
  @Action(CustomerImageGet)
  customer(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CustomerImageGetResource(deps), session, input);
  }

  @Get('banner/:file')
  @Action(BannerImageGet)
  banner(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new BannerImageGetResource(deps), session, input);
  }

  @Get('unit/:file')
  @Action(UnitLogoGet)
  unit(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new UnitLogoGetResource(deps), session, input);
  }
}
