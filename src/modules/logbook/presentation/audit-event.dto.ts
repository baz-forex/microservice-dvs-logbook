import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import {
  AUDIT_ACTIONS,
  AUDIT_LIMITS,
  type AuditAction,
  type AuditDocument,
} from "../domain/audit-event";

export class CreateAuditEventDto {
  @ApiProperty({ maxLength: AUDIT_LIMITS.identifier })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.identifier)
  claveIdempotencia!: string;

  @ApiProperty({ maxLength: AUDIT_LIMITS.userIdentifier })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.userIdentifier)
  idUsuario!: string;

  @ApiProperty({ maxLength: AUDIT_LIMITS.module })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.module)
  idModulo!: string;

  @ApiProperty({ enum: AUDIT_ACTIONS })
  @IsIn(AUDIT_ACTIONS)
  tipoAccion!: AuditAction;

  @ApiProperty({ maxLength: AUDIT_LIMITS.description })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.description)
  descripcion!: string;

  @ApiPropertyOptional({ maxLength: AUDIT_LIMITS.personName })
  @IsOptional()
  @IsString()
  @MaxLength(AUDIT_LIMITS.personName)
  nombre?: string;

  @ApiPropertyOptional({ maxLength: AUDIT_LIMITS.personName })
  @IsOptional()
  @IsString()
  @MaxLength(AUDIT_LIMITS.personName)
  apellidoPaterno?: string;

  @ApiPropertyOptional({ maxLength: AUDIT_LIMITS.personName })
  @IsOptional()
  @IsString()
  @MaxLength(AUDIT_LIMITS.personName)
  apellidoMaterno?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  datosAnteriores?: AuditDocument;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  datosActuales?: AuditDocument;
}
