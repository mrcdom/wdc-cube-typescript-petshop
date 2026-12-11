/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `demo` subject on the server: generated images, progress of the slow tasks and the demo controls.
 */
import type { ResourceClass } from '../../rest/resource';
import { AvatarImageGetResource } from './AvatarImageGetResource';
import { BannerImageGetResource } from './BannerImageGetResource';
import { CustomerImageGetResource } from './CustomerImageGetResource';
import { DemoConfigGetResource } from './DemoConfigGetResource';
import { DemoConfigUpdateResource } from './DemoConfigUpdateResource';
import { DemoRestoreResource } from './DemoRestoreResource';
import { DemoStateGetResource } from './DemoStateGetResource';
import { PetImageGetResource } from './PetImageGetResource';
import { ProductImageGetResource } from './ProductImageGetResource';
import { TaskGetResource } from './TaskGetResource';
import { UnitLogoGetResource } from './UnitLogoGetResource';

export {
  AvatarImageGetResource,
  BannerImageGetResource,
  CustomerImageGetResource,
  DemoConfigGetResource,
  DemoConfigUpdateResource,
  DemoRestoreResource,
  DemoStateGetResource,
  PetImageGetResource,
  ProductImageGetResource,
  TaskGetResource,
  UnitLogoGetResource,
};

/** The subject's Resources, in the router's lookup order. */
export const DEMO_RESOURCES: readonly ResourceClass[] = [
  PetImageGetResource,
  ProductImageGetResource,
  AvatarImageGetResource,
  CustomerImageGetResource,
  BannerImageGetResource,
  UnitLogoGetResource,
  TaskGetResource,
  DemoConfigGetResource,
  DemoConfigUpdateResource,
  DemoRestoreResource,
  DemoStateGetResource,
];
