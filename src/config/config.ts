import dotenv from 'dotenv';
import type { ClassTransformOptions } from 'class-transformer';
import { validateEnv } from '../validate-env';

dotenv.config();

export type DatabaseEngine = 'mongodb' | 'documentdb';

export interface AppConfig {
  nodeEnv: string;
  port: number;
  microserviceUrl: string;
  microservicePrefix: string;
  microserviceVersion: string;
  microservicePath: string;
  useInMemory: boolean;
  databaseEngine: DatabaseEngine;
  mongoUri?: string;
  logbookDb?: string;
  logbookCollection?: string;
  coordinationCollection: string;
  coordinationEnabled: boolean;
  coordinationIndexManagementEnabled: boolean;
  coordinationReservationMs: number;
  auditAllowedConsumers: readonly string[];
  tokenHeader: string;
  accessHeader: string;
  proxyHeaderName: string;
  securityHeaderName: string;
  verificationHeader?: string;
  logLevel: string;
  monitoringEnabled: boolean;
  serializer: ClassTransformOptions;
}

function normalizePath(value: string): string {
  const path = value.trim().replace(/^\/+|\/+$/g, '');
  return path ? `/${path}` : '';
}

function normalizeVersion(value: string): string {
  const version = value.trim().replace(/^\/+|\/+$/g, '');
  if (!version) return '';
  return version.startsWith('v') ? version.slice(1) : version;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const useInMemory = env.USE_IN_MEMORY === 'true' || env.NODE_ENV === 'test';
  const nodeEnv = env.NODE_ENV?.trim() || 'development';
  if (!['development', 'test', 'production', 'staging'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be one of: development, test, production, staging');
  }
  const databaseEngine = env.DATABASE_ENGINE?.trim() || 'mongodb';
  if (databaseEngine !== 'mongodb' && databaseEngine !== 'documentdb') {
    throw new Error(`DATABASE_ENGINE must be one of: mongodb, documentdb; received "${databaseEngine}"`);
  }

  const required = ['MICROSERVICE_PORT'];
  if (nodeEnv !== 'test' && !useInMemory) {
    required.push('LOGBOOK_ALLOWED_CONSUMERS');
  }
  if (!useInMemory) {
    required.push(...(databaseEngine === 'mongodb'
      ? ['MONGO_URI', 'LOGBOOK_DB', 'LOGBOOK_COLLECTION']
      : [
        'DOCUMENT_DB_DATABASE',
        'DOCUMENT_DB_CONNECTION_ATTEMPTS',
        'DOCUMENT_DB_CONNECTION_TIMEOUT',
        'DOCUMENT_DB_CERTIFICATED_NAME',
        'DOCUMENT_DB_CREDENTIALS_SECRET',
        'DOCUMENT_DB_URI',
        'LOGBOOK_DB',
        'LOGBOOK_COLLECTION'
      ]));
  }
  const missing = required.filter(key => !env[key]?.trim());
  if (missing.length > 0) throw new Error(`Missing required configuration: ${missing.join(', ')}`);

  const auditAllowedConsumers = (env.LOGBOOK_ALLOWED_CONSUMERS?.trim()
    || (nodeEnv === 'test' ? 'synthetic-logbook-consumer' : ''))
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);

  const port = Number(env.MICROSERVICE_PORT);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('MICROSERVICE_PORT must be a valid TCP port');
  }
  const microservicePrefix = normalizePath(env.MICROSERVICE_PREFIX || '');
  const microserviceVersion = normalizeVersion(env.MICROSERVICE_VERSION || '1') || '1';
  const microservicePath = `${microservicePrefix}/v${microserviceVersion}`.replace(/\/+/g, '/').replace(/\/$/, '');
  const microserviceUrl = (env.MICROSERVICE_URL?.trim() || `http://localhost:${port}`).replace(/\/+$/, '');
  try {
    new URL(microserviceUrl);
  } catch {
    throw new Error('MICROSERVICE_URL must be a valid URL');
  }
  const proxyHeaderName = env.PROXY_HEADER_NAME?.trim()
    || env.PROXY_TOKEN_HEADER?.trim()
    || 'token';
  const securityHeaderName = env.SECURITY_HEADER_NAME?.trim()
    || env.PROXY_ACCESS_HEADER?.trim()
    || 'x-id-acceso';
  const serializer: ClassTransformOptions = {
    excludePrefixes: ['_'],
    enableCircularCheck: true,
    excludeExtraneousValues: true,
    exposeDefaultValues: true
  };
  const coordinationGates = new Set(
    (env.LOGBOOK_COORDINATION_GATES || '')
      .split(',')
      .map(value => value.trim())
      .filter(Boolean)
  );
  const requiredCoordinationGates = [
    'security',
    'data',
    'persistence',
    'idempotency',
    'rollback',
    'cutover'
  ];
  const coordinationEnabled = env.LOGBOOK_COORDINATION_ENABLED === 'true'
    && (nodeEnv === 'test' || requiredCoordinationGates.every(gate => coordinationGates.has(gate)));
  const coordinationReservationMs = Number(env.LOGBOOK_COORDINATION_RESERVATION_MS || 120000);
  if (!Number.isInteger(coordinationReservationMs) || coordinationReservationMs <= 0) {
    throw new Error('LOGBOOK_COORDINATION_RESERVATION_MS must be a positive integer');
  }

  return {
    nodeEnv,
    port,
    microserviceUrl,
    microservicePrefix,
    microserviceVersion,
    microservicePath,
    useInMemory,
    databaseEngine,
    ...(env.MONGO_URI?.trim() ? { mongoUri: env.MONGO_URI.trim() } : {}),
    ...(env.LOGBOOK_DB?.trim() ? { logbookDb: env.LOGBOOK_DB.trim() } : {}),
    ...(env.LOGBOOK_COLLECTION?.trim() ? { logbookCollection: env.LOGBOOK_COLLECTION.trim() } : {}),
    coordinationCollection: env.LOGBOOK_COORDINATION_COLLECTION?.trim() || 'operacionesAuditoria',
    coordinationEnabled,
    coordinationIndexManagementEnabled: env.LOGBOOK_COORDINATION_INDEX_MANAGEMENT === 'true',
    coordinationReservationMs,
    auditAllowedConsumers,
    tokenHeader: proxyHeaderName,
    accessHeader: securityHeaderName,
    proxyHeaderName,
    securityHeaderName,
    ...(env.PROXY_VERIFICATION_HEADER?.trim() ? { verificationHeader: env.PROXY_VERIFICATION_HEADER.trim() } : {}),
    logLevel: env.LOG_LEVEL || 'info',
    monitoringEnabled: env.AWS_LOG_ENABLED !== 'false',
    serializer
  };
}

export function configuration(): Record<string, unknown> {
  const config = loadConfig(process.env);
  return {
    app: config,
    server: {
      url: config.microserviceUrl,
      prefix: config.microservicePrefix,
      port: config.port,
      version: config.microserviceVersion
    },
    database: {
      engine: config.databaseEngine,
      uri: config.mongoUri,
      logbookName: config.logbookDb,
      logbookCollection: config.logbookCollection,
      coordinationCollection: config.coordinationCollection
    },
    headers: {
      token: config.tokenHeader,
      access: config.accessHeader,
      verification: config.verificationHeader
    },
    serializer: config.serializer,
  };
}

export { validateEnv };
