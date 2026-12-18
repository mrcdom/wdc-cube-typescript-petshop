/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The root module: the data backend and the core server as global providers, the context middleware, the global
 * guard, interceptors and filter, and the areas — one controller per subject and, last, the 404/405 (Express looks
 * up routes in registration order).
 */
import { Inject, Module, RequestMethod, type DynamicModule, type MiddlewareConsumer, type NestModule, type OnApplicationShutdown } from '@nestjs/common';
import type { PetshopBackend } from 'petshop-backend-domain';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { CatalogModule } from './catalog/catalog.module';
import { DemoModule } from './demo/demo.module';
import { FallbackModule } from './fallback.controller';
import { CustomersModule } from './customers/customers.module';
import { FilesModule } from './files/files.controller';
import { HealthModule } from './health.controller';
import { HttpErrorFilter } from './http-error.filter';
import { PetsModule } from './pets/pets.module';
import { SimulationInterceptor, TransactionInterceptor, WebResponseInterceptor } from './interceptors';
import { RequestContextMiddleware } from './request-context.middleware';
import { ScheduleModule } from './schedule/schedule.module';
import { SessionGuard } from './session.guard';
import { StockModule } from './stock/stock.controller';
import { SuppliersModule } from './suppliers/suppliers.controller';
import { SessionModule } from './session/session.controller';
import { BACKEND, CORE_SERVER, SERVER_OPTIONS, type PetshopNestOptions } from './tokens';
import { UnitsModule } from './units/units.module';
import { CampaignsModule } from './campaigns/campaigns.controller';
import { ReportsModule } from './reports/reports.module';
import { SalesModule } from './sales/sales.controller';
import { CashModule } from './cash/cash.controller';

@Module({})
export class AppModule implements NestModule, OnApplicationShutdown {
  constructor(@Inject(BACKEND) private readonly backend: PetshopBackend) {}

  static forRoot({ backend, server, options = {} }: PetshopNestOptions): DynamicModule {
    return {
      module: AppModule,
      global: true,
      imports: [
        HealthModule,
        SessionModule,
        UnitsModule,
        FilesModule,
        CampaignsModule,
        ReportsModule,
        DemoModule,
        ScheduleModule,
        SalesModule,
        CashModule,
        CustomersModule,
        PetsModule,
        CatalogModule,
        StockModule,
        SuppliersModule,
        FallbackModule,
      ],
      providers: [
        { provide: BACKEND, useValue: backend },
        { provide: CORE_SERVER, useValue: server },
        { provide: SERVER_OPTIONS, useValue: options },
        { provide: APP_GUARD, useClass: SessionGuard },
        // outside in: writing the core Response, simulation, transaction
        { provide: APP_INTERCEPTOR, useClass: WebResponseInterceptor },
        { provide: APP_INTERCEPTOR, useClass: SimulationInterceptor },
        { provide: APP_INTERCEPTOR, useClass: TransactionInterceptor },
        { provide: APP_FILTER, useClass: HttpErrorFilter },
      ],
      exports: [BACKEND, CORE_SERVER, SERVER_OPTIONS],
    };
  }

  /** The application closed: the backend's work in the background stops (the outbox's sweeper and retries). */
  onApplicationShutdown(): void {
    this.backend.close?.();
  }

  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes({ path: '*path', method: RequestMethod.ALL });
  }
}
