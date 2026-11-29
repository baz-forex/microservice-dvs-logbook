import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Logger, ValidationPipe, VersioningType } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import * as expressWinston from "express-winston";
import { WinstonModule } from "nest-winston";
import { AppModule } from "./app.module";
import { loadConfig } from "./config/config";
import { correlationMiddleware } from "./common/correlation";
import { createLoggerHttpConfig } from "./common/http-logger";
import { createValidationException } from "./common/validation";

type CorporateLoggerModule = typeof import("@gs/logger");

function loadCorporateLogger(): CorporateLoggerModule {
  if (process.env.AWS_LOG_ENABLED !== "false") {
    return require("@gs/logger") as CorporateLoggerModule;
  }

  // @gs/logger instala un intervalo de vaciado al cargar su transporte de consola.
  // La ruta deshabilitada sigue usando su formateador corporativo, pero no debe
  // conservar un identificador de monitoreo cuando MonitoringModule no se compone intencionalmente.
  const timers: ReturnType<typeof setInterval>[] = [];
  const originalSetInterval = globalThis.setInterval;
  globalThis.setInterval = ((...args: Parameters<typeof setInterval>) => {
    const timer = originalSetInterval(...args);
    timers.push(timer);
    return timer;
  }) as typeof setInterval;
  try {
    return require("@gs/logger") as CorporateLoggerModule;
  } finally {
    globalThis.setInterval = originalSetInterval;
    timers.forEach((timer) => clearInterval(timer));
  }
}

const { loggerConfig, loggerHttpConfig } = loadCorporateLogger();

export async function createApplication() {
  const config = loadConfig();
  process.env.PROXY_HEADER_NAME ||= config.proxyHeaderName;
  process.env.SECURITY_HEADER_NAME ||= config.securityHeaderName;
  const app = await NestFactory.create(AppModule, {
    // logger: WinstonModule.createLogger(loggerConfig),
    rawBody: true,
  });
  app.use(correlationMiddleware);
  app.use(expressWinston.logger(createLoggerHttpConfig(loggerHttpConfig)));
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      validationError: { target: false, value: false },
      exceptionFactory: createValidationException,
    }),
  );
  if (config.microservicePrefix) app.setGlobalPrefix(config.microservicePrefix);
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: config.microserviceVersion,
  });
  const document = new DocumentBuilder()
    .setTitle("Catalogos Divisas")
    .setDescription("Legacy-compatible reference catalogs API")
    .addServer(`${config.microserviceUrl}${config.microservicePath}`)
    .setVersion("1.0")
    .addApiKey(
      { type: "apiKey", name: config.proxyHeaderName, in: "header" },
      "proxy-token",
    )
    .addApiKey(
      { type: "apiKey", name: config.securityHeaderName, in: "header" },
      "proxy-access",
    )
    .build();
  const swaggerPath = `${config.microservicePath.replace(/^\/+/, "")}/swagger`;
  SwaggerModule.setup(
    swaggerPath,
    app,
    SwaggerModule.createDocument(app, document),
    {
      useGlobalPrefix: false,
    },
  );
  return { app, config };
}

async function bootstrap(): Promise<void> {
  const { app, config } = await createApplication();
  await app.listen(config.port);
  const serviceUrl = `${config.microserviceUrl}${config.microservicePath}`;
  Logger.log(`Microservice running on ${serviceUrl}`);
  Logger.log(`Swagger is running on ${serviceUrl}/swagger`);
}

if (require.main === module) void bootstrap();
