/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The ambient values of a query (`QueryAmbient` of wdc-persistence-domain), declared once for both backends: what the
 * static mappings (`XxxRepositoryImpl.QUERY`) read from the request while a query runs (`ctx.ambient`). Each
 * repository passes them with every query (`{ ambient }`); the memory backend adds its database
 * (`petshop-backend-memory`).
 */
import type { Locale } from './locale';

declare module 'wdc-persistence-domain' {
  interface QueryAmbient {
    /** The language of the translatable columns (read and compared in it). */
    readonly locale: Locale;
    /** The reference day (`YYYY-MM-DD`) of the derived fields (the customer's situation). */
    readonly day: string;
    /**
     * The unit whose stock levels the products' derived `stock` and `minimum` sum (`ProductCriteria.stockOf`, passed
     * by the product repositories); absent: every unit.
     */
    readonly stockUnitId?: number | undefined;
  }
}

export {};
