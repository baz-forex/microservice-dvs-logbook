import type { LoggerService, LogLevel } from '@nestjs/common';
import { sanitizeForLogging } from './http-logger';

const sensitiveSecurityMessage = /\[SERVICE\].*(llaves|headers)|headers?:|authorization:|token["':=]|password["':=]|cookie["':=]|accesoPrivado|accesoPublico|accesoSimetrico|codigoAutentificacionHash|x-id-acceso/i;
const REDACTED_SECURITY_MESSAGE = '[REDACTED_SECURITY_EVENT]';

function sanitizeMessage(value: unknown): unknown {
  if (typeof value === 'string') {
    return sensitiveSecurityMessage.test(value)
      ? REDACTED_SECURITY_MESSAGE
      : value;
  }
  if (value instanceof Error) {
    return new Error('Internal logging error');
  }
  return sanitizeForLogging(value);
}

/**
 * The installed corporate crypto package logs key-service request headers and
 * responses as message strings. Keep that dependency unchanged and redact
 * those messages at the application's logger boundary.
 */
export class RedactingLogger implements LoggerService {
  constructor(private readonly delegate: LoggerService) {}

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.delegate.log(sanitizeMessage(message), ...optionalParams.map(sanitizeMessage));
  }

  fatal(message: unknown, ...optionalParams: unknown[]): void {
    this.delegate.fatal?.(sanitizeMessage(message), ...optionalParams.map(sanitizeMessage));
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.delegate.error(sanitizeMessage(message), ...optionalParams.map(sanitizeMessage));
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.delegate.warn(sanitizeMessage(message), ...optionalParams.map(sanitizeMessage));
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.delegate.debug?.(sanitizeMessage(message), ...optionalParams.map(sanitizeMessage));
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.delegate.verbose?.(sanitizeMessage(message), ...optionalParams.map(sanitizeMessage));
  }

  setLogLevels(levels: LogLevel[]): void {
    this.delegate.setLogLevels?.(levels);
  }
}
