/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/img` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get, Param, Query } from '@nestjs/common';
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
import { Action, CurrentSession, Deps, execute } from '../actions';

@Controller('img')
export class ImagesController {
  @Get('pet/:file')
  @Action(PetImageGet)
  pet(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string, @Query('v') variant?: string): Promise<Response> {
    const resource = new PetImageGetResource(deps).file(file);
    if (variant !== undefined) resource.queryParams['v'] = variant;
    return execute(resource, session);
  }

  @Get('product/:file')
  @Action(ProductImageGet)
  product(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string): Promise<Response> {
    return execute(new ProductImageGetResource(deps).file(file), session);
  }

  @Get('avatar/:file')
  @Action(AvatarImageGet)
  avatar(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string): Promise<Response> {
    return execute(new AvatarImageGetResource(deps).file(file), session);
  }

  @Get('customer/:file')
  @Action(CustomerImageGet)
  customer(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string): Promise<Response> {
    return execute(new CustomerImageGetResource(deps).file(file), session);
  }

  @Get('banner/:file')
  @Action(BannerImageGet)
  banner(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string, @Query('w') width?: string): Promise<Response> {
    // the width goes as it came (text): the Resource ignores anything that is not an integer in range
    const resource = new BannerImageGetResource(deps).file(file);
    if (width !== undefined) resource.queryParams['w'] = width;
    return execute(resource, session);
  }

  @Get('unit/:file')
  @Action(UnitLogoGet)
  unit(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string): Promise<Response> {
    return execute(new UnitLogoGetResource(deps).file(file), session);
  }
}
