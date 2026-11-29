import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { AUDIT_LIMITS } from '../domain/audit-event';

export class AuditQueryDto {
  @ApiProperty({ maxLength: AUDIT_LIMITS.module })
  @IsString()
  @MaxLength(AUDIT_LIMITS.module)
  idModulo!: string;

  @ApiPropertyOptional({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  fechaInicio?: string;

  @ApiPropertyOptional({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  fechaFin?: string;

  @ApiPropertyOptional({ maxLength: AUDIT_LIMITS.userIdentifier })
  @IsOptional()
  @IsString()
  @MaxLength(AUDIT_LIMITS.userIdentifier)
  idUsuario?: string;
}
