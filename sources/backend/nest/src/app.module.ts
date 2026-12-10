/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O módulo raiz: o backend de dados e o servidor do núcleo como provedores globais, o middleware de contexto, a
 * guarda, os interceptadores e o filtro globais, e as áreas — um controlador por assunto e, por último, o 404/405
 * (o Express procura as rotas na ordem de registro).
 */
import { Module, RequestMethod, type DynamicModule, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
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
export class AppModule implements NestModule {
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
        // de fora para dentro: escrita da Response do núcleo, simulação, transação
        { provide: APP_INTERCEPTOR, useClass: WebResponseInterceptor },
        { provide: APP_INTERCEPTOR, useClass: SimulationInterceptor },
        { provide: APP_INTERCEPTOR, useClass: TransactionInterceptor },
        { provide: APP_FILTER, useClass: HttpErrorFilter },
      ],
      exports: [BACKEND, CORE_SERVER, SERVER_OPTIONS],
    };
  }

  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes({ path: '*path', method: RequestMethod.ALL });
  }
}
