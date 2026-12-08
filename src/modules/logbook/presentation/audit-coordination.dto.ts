import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  CANCELLATION_REASONS,
  RECONCILIATION_RESULTS,
  type CancellationReason,
  type ReconciliationResult
} from '../domain/audit-coordination';
import {
  AUDIT_ACTIONS,
  AUDIT_LIMITS,
  type AuditAction,
  type AuditDocument
} from '../domain/audit-event';

abstract class CoordinationPayloadDto {
  @ApiProperty({ maxLength: AUDIT_LIMITS.identifier })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.identifier)
  claveIdempotencia!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  datosVerificados?: AuditDocument;
}

export class PrepareAuditDto {
  @ApiProperty({ maxLength: AUDIT_LIMITS.identifier })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.identifier)
  idOperacion!: string;

  @ApiProperty({ maxLength: AUDIT_LIMITS.identifier })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.identifier)
  claveIdempotencia!: string;

  @ApiProperty({ maxLength: AUDIT_LIMITS.module })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.module)
  idModulo!: string;

  @ApiProperty({ maxLength: AUDIT_LIMITS.userIdentifier })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.userIdentifier)
  idUsuario!: string;

  @ApiProperty({ enum: AUDIT_ACTIONS })
  @IsIn(AUDIT_ACTIONS)
  tipoAccion!: AuditAction;

  @ApiProperty({ maxLength: AUDIT_LIMITS.description })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.description)
  descripcionAccion!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  datosAnteriores?: AuditDocument;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  datosActuales?: AuditDocument;
}

export class ConfirmAuditDto extends CoordinationPayloadDto {}

export class CancelAuditDto {
  @ApiProperty({ maxLength: AUDIT_LIMITS.identifier })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.identifier)
  claveIdempotencia!: string;

  @ApiProperty({ enum: CANCELLATION_REASONS })
  @IsIn(CANCELLATION_REASONS)
  motivo!: CancellationReason;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  datosVerificados?: AuditDocument;
}

export class ReconcileAuditDto {
  @ApiProperty({ maxLength: AUDIT_LIMITS.identifier })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.identifier)
  claveIdempotencia!: string;

  @ApiProperty({ enum: RECONCILIATION_RESULTS })
  @IsIn(RECONCILIATION_RESULTS)
  resultado!: ReconciliationResult;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  datosVerificados?: AuditDocument;
}
