import { bool, cleanEnv, num, port, str, url } from "envalid";
import { accessSync, constants as fsConstants, mkdirSync, statSync } from "node:fs";
import { COLLECTION_KEYS } from "./config/collection-keys";

const ENVIRONMENTS = ["development", "test", "production", "staging"] as const;
const DATABASE_ENGINES = ["mongodb", "documentdb"] as const;

const knownEnvironmentKeys = [
  "NODE_ENV",
  "MICROSERVICE_PORT",
  "MICROSERVICE_URL",
  "MICROSERVICE_PREFIX",
  "MICROSERVICE_VERSION",
  "USE_IN_MEMORY",
  "DATABASE_ENGINE",
  "MONGO_URI",
  "CATALOGS_DB",
  "LOGBOOK_DB",
  "LOGBOOK_COLLECTION",
  "LOGBOOK_ALLOWED_CONSUMERS",
  "DOCUMENT_DB_DATABASE",
  "DOCUMENT_DB_CONNECTION_ATTEMPTS",
  "DOCUMENT_DB_CONNECTION_TIMEOUT",
  "DOCUMENT_DB_CERTIFICATED_NAME",
  "DOCUMENT_DB_CREDENTIALS_SECRET",
  "DOCUMENT_DB_URI",
  "TEMP_FILES_PATH",
  "PROXY_HEADER_NAME",
  "PROXY_TOKEN_HEADER",
  "PROXY_ACCESS_HEADER",
  "SECURITY_HEADER_NAME",
  "PROXY_VERIFICATION_HEADER",
  "PROXY_SECRET_KEY",
  "PROXY_AUTH_USER",
  "PROXY_AUTH_PASSWORD",
  "PROXY_AUTH_URL",
  "COMMONS_APIGEE_URL",
  "ASYMMETRIC_CRYPTO_PUBLIC_KEY",
  "ASYMMETRIC_CRYPTO_PRIVATE_KEY",
  "SECURITY_ENCRYPTION_SYMMETRIC_KEY",
  "SECURITY_ENCRYPTION_HMACKEY",
  "SECURITY_HASHING_PRIVATE_KEY",
  "SECURITY_ENCRYPTION_TTL",
  "SECURITY_SERVICE_URL",
  "SECURITY_PREFIX",
  "SECURITY_SERVICE_VERSION",
  "SECURITY_SERVICE_KEYS_PATH",
  "SECURITY_PGP_PASSPHRASE",
  "HMAC_ENCRYPTION_KEY",
  "HMAC_ENCRYPTION_VALUE",
  "DOCUMENT_DB_CERTIFICATE_PARTS",
  "AWS_LOG_ENABLED",
  "AWS_REGION",
  "AWS_LOG_BUCKET",
  "AWS_LOG_PREFIX",
  "AWS_LOG_MAX_SIZE",
  "AWS_LOG_UPLOAD_INTERVAL",
  "AWS_LOG_REGION",
  "LOG_LEVEL",
  ...COLLECTION_KEYS,
];

const requiredWhen = (
  condition: (env: Record<string, unknown>) => boolean,
) => ({
  default: undefined,
  requiredWhen: condition,
});

function isExternalEnvironment(env: Record<string, unknown>): boolean {
  return env.NODE_ENV !== "test" && env.USE_IN_MEMORY !== true;
}

function isMongoEnvironment(env: Record<string, unknown>): boolean {
  return isExternalEnvironment(env) && env.DATABASE_ENGINE === "mongodb";
}

function isDocumentDbEnvironment(env: Record<string, unknown>): boolean {
  return isExternalEnvironment(env) && env.DATABASE_ENGINE === "documentdb";
}

function isMonitoringEnabled(env: Record<string, unknown>): boolean {
  return env.AWS_LOG_ENABLED !== "false";
}

function validateMonitoringDirectory(path: unknown): boolean {
  if (typeof path !== "string" || path.trim() === "") return false;
  try {
    mkdirSync(path, { recursive: true });
    if (!statSync(path).isDirectory()) return false;
    accessSync(path, fsConstants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function normalizeAliases(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const normalized = { ...config };

  if (
    normalized.PROXY_HEADER_NAME === undefined &&
    normalized.PROXY_TOKEN_HEADER !== undefined
  ) {
    normalized.PROXY_HEADER_NAME = normalized.PROXY_TOKEN_HEADER;
  }
  if (
    normalized.SECURITY_HEADER_NAME === undefined &&
    normalized.PROXY_ACCESS_HEADER !== undefined
  ) {
    normalized.SECURITY_HEADER_NAME = normalized.PROXY_ACCESS_HEADER;
  }

  return normalized;
}

function normalizeEmptyValues(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const normalized = { ...config };
  for (const key of knownEnvironmentKeys) {
    if (typeof normalized[key] === "string" && normalized[key].trim() === "") {
      delete normalized[key];
    }
  }
  return normalized;
}

export class EnvironmentValidationError extends Error {
  constructor(public readonly variables: string[]) {
    super(`Invalid environment configuration: ${variables.join(", ")}`);
    this.name = "EnvironmentValidationError";
  }
}

/**
 * Valida y normaliza únicamente el contrato de entorno que pertenece a este servicio.
 *
 * El reporte incluye deliberadamente solo nombres de variables. Nunca serializa
 * el entorno de entrada ni el valor que falló la validación.
 */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const input = normalizeEmptyValues(normalizeAliases(config));
  const clean = cleanEnv(
    input,
    {
      NODE_ENV: str({ choices: ENVIRONMENTS, default: "development" }),
      MICROSERVICE_PORT: port(),
      MICROSERVICE_URL: url({ default: "http://localhost:5050" }),
      MICROSERVICE_PREFIX: str({ default: "/" }),
      MICROSERVICE_VERSION: str({ default: "1" }),
      USE_IN_MEMORY: bool({ default: false }),
      DATABASE_ENGINE: str({ choices: DATABASE_ENGINES, default: "mongodb" }),

      MONGO_URI: str(requiredWhen(isMongoEnvironment)),
      CATALOGS_DB: str(requiredWhen(isMongoEnvironment)),
      LOGBOOK_DB: str(requiredWhen(isExternalEnvironment)),
      LOGBOOK_COLLECTION: str(requiredWhen(isExternalEnvironment)),
      LOGBOOK_ALLOWED_CONSUMERS: str(requiredWhen(isExternalEnvironment)),
      DOCUMENT_DB_DATABASE: str(requiredWhen(isDocumentDbEnvironment)),
      DOCUMENT_DB_CONNECTION_ATTEMPTS: num(
        requiredWhen(isDocumentDbEnvironment),
      ),
      DOCUMENT_DB_CONNECTION_TIMEOUT: num(
        requiredWhen(isDocumentDbEnvironment),
      ),
      DOCUMENT_DB_CERTIFICATED_NAME: str(requiredWhen(isDocumentDbEnvironment)),
      DOCUMENT_DB_CREDENTIALS_SECRET: str(
        requiredWhen(isDocumentDbEnvironment),
      ),
      DOCUMENT_DB_URI: str(requiredWhen(isDocumentDbEnvironment)),
      TEMP_FILES_PATH: str(requiredWhen(isMonitoringEnabled)),

      ...Object.fromEntries(COLLECTION_KEYS.map(name => [name, str()])),

      PROXY_HEADER_NAME: str({ default: "token" }),
      PROXY_TOKEN_HEADER: str({ default: undefined }),
      PROXY_ACCESS_HEADER: str({ default: undefined }),
      SECURITY_HEADER_NAME: str({ default: "x-id-acceso" }),
      PROXY_VERIFICATION_HEADER: str({ default: undefined }),
      PROXY_SECRET_KEY: str(requiredWhen(isExternalEnvironment)),
      PROXY_AUTH_USER: str({ default: "" }),
      PROXY_AUTH_PASSWORD: str({ default: "" }),
      PROXY_AUTH_URL: str({ default: "" }),
      COMMONS_APIGEE_URL: str({ default: "" }),

      SECURITY_ENCRYPTION_SYMMETRIC_KEY: str(
        requiredWhen(isExternalEnvironment),
      ),
      SECURITY_ENCRYPTION_HMACKEY: str(requiredWhen(isExternalEnvironment)),
      ASYMMETRIC_CRYPTO_PUBLIC_KEY: str({ default: "" }),
      ASYMMETRIC_CRYPTO_PRIVATE_KEY: str({ default: "" }),
      SECURITY_HASHING_PRIVATE_KEY: str({ default: "" }),
      SECURITY_ENCRYPTION_TTL: str(requiredWhen(isExternalEnvironment)),
      SECURITY_SERVICE_URL: str(requiredWhen(isExternalEnvironment)),
      SECURITY_PREFIX: str(requiredWhen(isExternalEnvironment)),
      SECURITY_SERVICE_VERSION: str(requiredWhen(isExternalEnvironment)),
      SECURITY_SERVICE_KEYS_PATH: str(requiredWhen(isExternalEnvironment)),
      SECURITY_PGP_PASSPHRASE: str({ default: "" }),
      HMAC_ENCRYPTION_KEY: str({ default: "" }),
      HMAC_ENCRYPTION_VALUE: str({ default: "" }),
      DOCUMENT_DB_CERTIFICATE_PARTS: str({ default: "" }),

      AWS_LOG_ENABLED: str({ default: "true" }),
      AWS_LOG_REGION: str(requiredWhen(isMonitoringEnabled)),
      AWS_LOG_BUCKET: str(requiredWhen(isMonitoringEnabled)),
      AWS_LOG_PREFIX: str(requiredWhen(isMonitoringEnabled)),
      AWS_LOG_MAX_SIZE: num(requiredWhen(isMonitoringEnabled)),
      AWS_LOG_UPLOAD_INTERVAL: num({ default: 10000 }),
      AWS_REGION: str({ default: "us-east-1" }),
      LOG_LEVEL: str({ default: "info" }),
    },
    {
      reporter: ({ errors }) => {
        const variables = Object.keys(errors).sort();
        if (variables.length > 0)
          throw new EnvironmentValidationError(variables);
      },
    },
  );

  const validatedConfig: Record<string, unknown> = { ...input, ...clean };
  const monitoringEnabled = clean.AWS_LOG_ENABLED !== "false";
  const invalidMonitoringVariables: string[] = [];
  if (monitoringEnabled) {
    if (typeof clean.AWS_LOG_MAX_SIZE !== "number" || clean.AWS_LOG_MAX_SIZE <= 0) {
      invalidMonitoringVariables.push("AWS_LOG_MAX_SIZE");
    }
    if (
      typeof clean.AWS_LOG_UPLOAD_INTERVAL !== "number"
      || clean.AWS_LOG_UPLOAD_INTERVAL <= 0
    ) {
      invalidMonitoringVariables.push("AWS_LOG_UPLOAD_INTERVAL");
    }
    if (!validateMonitoringDirectory(clean.TEMP_FILES_PATH)) {
      invalidMonitoringVariables.push("TEMP_FILES_PATH");
    }
  }
  if (invalidMonitoringVariables.length > 0) {
    throw new EnvironmentValidationError([...new Set(invalidMonitoringVariables)].sort());
  }
  if (input.MICROSERVICE_URL === undefined) {
    validatedConfig.MICROSERVICE_URL = `http://localhost:${String(clean.MICROSERVICE_PORT)}`;
  }

  // Mantiene disponible el entorno del proceso para los paquetes que lo leen
  // directamente, pero solo escribe valores validados y nunca lo reemplaza
  // con un mapa de entrada.
  if (config === process.env) {
    for (const [name, value] of Object.entries(validatedConfig)) {
      if (
        value !== undefined &&
        (typeof value === "string" ||
          typeof value === "number" ||
          typeof value === "boolean")
      ) {
        process.env[name] = String(value);
      }
    }
  }

  return validatedConfig;
}
