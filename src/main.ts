import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Logger, ValidationPipe, VersioningType } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { WINSTON_MODULE_NEST_PROVIDER } from "nest-winston";
import * as expressWinston from "express-winston";
import { AppModule, createAppModule } from "./app.module";
import type { AppModuleOptions } from "./app.module";
import { loadConfig } from "./config/config";
import { loadCorporateLogger } from "./common/corporate-logger";
import { correlationMiddleware } from "./common/correlation";
import { createLoggerHttpConfig } from "./common/http-logger";
import { createValidationException } from "./common/validation";
import { RedactingLogger } from "./common/redacting-logger";

const { loggerHttpConfig } = loadCorporateLogger();

export async function createApplication(options: AppModuleOptions = {}) {
  const config = loadConfig();
  process.env.PROXY_HEADER_NAME ||= config.proxyHeaderName;
  process.env.SECURITY_HEADER_NAME ||= config.securityHeaderName;
  // const app = await NestFactory.create(
  //   options.securityOverrides?.length ? createAppModule(options) : AppModule,
  //   {
  //     rawBody: true,
  //     bufferLogs: true,
  //   },
  // );
  // app.useLogger(new RedactingLogger(app.get(WINSTON_MODULE_NEST_PROVIDER)));
  const app = await NestFactory.create(AppModule, {
    // logger: WinstonModule.createLogger(loggerConfig),
    rawBody: true,
  });
  app.use(correlationMiddleware);
  app.use(expressWinston.logger(loggerHttpConfig));
  // app.use(expressWinston.logger(createLoggerHttpConfig(loggerHttpConfig)));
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
    .setTitle("Logbook Divisas")
    .setDescription("Portal-Divisas audit and logbook API")
    .addServer(`${config.microserviceUrl}${config.microservicePath}`)
    .setVersion("1.1.0")
    .addApiKey(
      { type: "apiKey", name: config.proxyHeaderName, in: "header" },
      "proxy-token",
    )
    .addApiKey(
      { type: "apiKey", name: config.securityHeaderName, in: "header" },
      "proxy-access",
    )
    .build();

  const openApiDocument = SwaggerModule.createDocument(app, document);

  for (const pathItem of Object.values(openApiDocument.paths ?? {})) {
    if (!pathItem) continue;
    for (const operation of Object.values(pathItem)) {
      if (
        !operation ||
        typeof operation !== "object" ||
        !("tags" in operation) ||
        !Array.isArray(operation.tags) ||
        !operation.tags.includes("Logbook")
      ) {
        continue;
      }

      operation.parameters ??= [];
      for (const headerName of [
        config.proxyHeaderName,
        config.securityHeaderName,
      ]) {
        const existingParameter = operation.parameters.find(
          (parameter: { in?: string; name?: string; required?: boolean }) =>
            parameter.in &&
            parameter.in === "header" &&
            parameter.name?.toLowerCase() === headerName.toLowerCase(),
        );
        if (existingParameter) {
          existingParameter.required = true;
          continue;
        }

        operation.parameters.push({
          name: headerName,
          in: "header",
          description: "Header corporativo requerido.",
          required: true,
          schema: { type: "string" },
        });
      }
    }
  }

  const swaggerPath = `${config.microservicePath.replace(/^\/+/, "")}/swagger`;
  SwaggerModule.setup(swaggerPath, app, openApiDocument, {
    useGlobalPrefix: false,
  });
  return { app, config, openApiDocument };
}

async function bootstrap(): Promise<void> {
  const { app, config } = await createApplication();
  await app.listen(config.port);
  const serviceUrl = `${config.microserviceUrl}${config.microservicePath}`;
  Logger.log(`Microservice running on ${serviceUrl}`);
  Logger.log(`Swagger is running on ${serviceUrl}/swagger`);
}

if (require.main === module) void bootstrap();
