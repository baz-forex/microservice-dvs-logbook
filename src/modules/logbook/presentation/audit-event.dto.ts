import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { AUDIT_ACTIONS, AUDIT_LIMITS, type AuditAction, type AuditDocument } from '../domain/audit-event';

export class CreateAuditEventDto {
  @ApiProperty({ maxLength: AUDIT_LIMITS.identifier })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.identifier)
  id!: string;

  @ApiProperty({ maxLength: AUDIT_LIMITS.module })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.module)
  moduleId!: string;

  @ApiProperty({ enum: AUDIT_ACTIONS })
  @IsIn(AUDIT_ACTIONS)
  action!: AuditAction;

  @ApiProperty({ maxLength: AUDIT_LIMITS.description })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.description)
  description!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  previousState?: AuditDocument;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  currentState?: AuditDocument;

  @ApiProperty({ maxLength: AUDIT_LIMITS.identifier })
  @IsString()
  @IsNotEmpty()
  @MaxLength(AUDIT_LIMITS.identifier)
  correlationId!: string;
}
