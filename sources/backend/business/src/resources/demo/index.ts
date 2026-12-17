/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `demo` subject on the server: generated images, progress of the slow tasks and the demo controls.
 */
import type { ApiImpl } from '../../rest/api-impl';
import { AvatarImageGetImpl } from './AvatarImageGetImpl';
import { BannerImageGetImpl } from './BannerImageGetImpl';
import { CustomerImageGetImpl } from './CustomerImageGetImpl';
import { DemoConfigGetImpl } from './DemoConfigGetImpl';
import { DemoConfigUpdateImpl } from './DemoConfigUpdateImpl';
import { DemoRestoreImpl } from './DemoRestoreImpl';
import { DemoStateGetImpl } from './DemoStateGetImpl';
import { PetImageGetImpl } from './PetImageGetImpl';
import { ProductImageGetImpl } from './ProductImageGetImpl';
import { TaskGetImpl } from './TaskGetImpl';
import { UnitLogoGetImpl } from './UnitLogoGetImpl';

export {
  AvatarImageGetImpl,
  BannerImageGetImpl,
  CustomerImageGetImpl,
  DemoConfigGetImpl,
  DemoConfigUpdateImpl,
  DemoRestoreImpl,
  DemoStateGetImpl,
  PetImageGetImpl,
  ProductImageGetImpl,
  TaskGetImpl,
  UnitLogoGetImpl,
};

/** The subject's implementations, in the router's lookup order. */
export const DEMO_API: readonly ApiImpl[] = [
  new PetImageGetImpl(),
  new ProductImageGetImpl(),
  new AvatarImageGetImpl(),
  new CustomerImageGetImpl(),
  new BannerImageGetImpl(),
  new UnitLogoGetImpl(),
  new TaskGetImpl(),
  new DemoConfigGetImpl(),
  new DemoConfigUpdateImpl(),
  new DemoRestoreImpl(),
  new DemoStateGetImpl(),
];
