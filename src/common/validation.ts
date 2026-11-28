import { HttpStatus } from '@nestjs/common';
import { ErrorCodes, HttpCustomException } from '@gs/errors';
import type { ValidationError } from 'class-validator';

function flattenErrors(errors: readonly ValidationError[], parentPath = ''): string[] {
  return errors.flatMap(error => {
    const path = parentPath ? `${parentPath}.${error.property}` : error.property;
    const current = Object.values(error.constraints ?? {}).map(message => `${path}: ${message}`);
    return [...current, ...flattenErrors(error.children ?? [], path)];
  });
}

export function validationDetails(errors: readonly ValidationError[]): string[] {
  const details = flattenErrors(errors);
  return details.length > 0 ? details : ['Petición no válida.'];
}

export function createValidationException(errors: readonly ValidationError[]): HttpCustomException {
  return new HttpCustomException(
    'Petición no válida.',
    ErrorCodes.DATA_VALIDATION_ERROR,
    HttpStatus.BAD_REQUEST,
    undefined,
    undefined,
    validationDetails(errors),
  );
}
