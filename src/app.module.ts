import './bootstrap-env';
import { DynamicModule, Module, Provider } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { WinstonModule } from 'nest-winston';
import { CatalogsModule } from './modules/catalogs/catalogs.module';
import { LogbookModule } from './modules/logbook/logbook.module';
import { CommonModule } from './modules/common';
import { MetricsInterceptor } from './common/metrics.interceptor';
import { MetricsSink } from './common/metrics';
import {
  AllExceptionsFilterProvider,
  ResponseInterceptorProvider,
  SerializerInterceptorProvider
} from './common/providers';
import { loadCorporateLogger } from './common/corporate-logger';
import { configuration, loadConfig } from './config/config';
import { validateEnv } from './validate-env';

const { loggerConfig } = loadCorporateLogger();

// No cargues MonitoringModule cuando el interruptor corporativo sea explícitamente falso.
// El paquete crea sus temporizadores de rotación de archivos al inicializar el módulo.
const monitoringModules = process.env.AWS_LOG_ENABLED !== 'false'
  ? [require('@gs/logger').MonitoringModule]
  : [];
const config = loadConfig();

@Module({
  imports: [
    CommonModule,
    WinstonModule.forRoot(loggerConfig),
    CatalogsModule.register({ database: config.databaseEngine }),
    LogbookModule,
    ...monitoringModules,
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      validate: validateEnv
    })
  ],
  providers: [
    AllExceptionsFilterProvider,
    ResponseInterceptorProvider,
    SerializerInterceptorProvider,
    MetricsSink,
    { provide: APP_INTERCEPTOR, useClass: MetricsInterceptor }
  ]
})
export class AppModule {}

export interface AppModuleOptions {
  securityOverrides?: readonly Provider[];
}

export function createAppModule(options: AppModuleOptions = {}): DynamicModule {
  class ConfiguredAppModule {}

  return {
    module: ConfiguredAppModule,
    imports: [
      CommonModule.register(options.securityOverrides),
      WinstonModule.forRoot(loggerConfig),
      CatalogsModule.register({ database: config.databaseEngine }),
      LogbookModule,
      ...monitoringModules,
      ConfigModule.forRoot({
        isGlobal: true,
        cache: true,
        load: [configuration],
        validate: validateEnv
      })
    ],
    providers: [
      AllExceptionsFilterProvider,
      ResponseInterceptorProvider,
      SerializerInterceptorProvider,
      MetricsSink,
      { provide: APP_INTERCEPTOR, useClass: MetricsInterceptor }
    ]
  };
}
