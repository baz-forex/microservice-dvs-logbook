import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsDefined, IsNotEmpty, IsOptional, IsString, ValidateIf } from 'class-validator';

abstract class CurrencyIdentifierDto {
  @ApiProperty({ required: false, name: 'id' })
  @ValidateIf(value => value._id === undefined)
  @IsString()
  @IsNotEmpty()
  id?: string;

  @ApiProperty({ required: false, name: '_id' })
  @ValidateIf(value => value.id === undefined)
  @IsString()
  @IsNotEmpty()
  _id?: string;

  resolvedId(): string | undefined { return this.id || this._id; }
}

export class UpdateCurrencyDto extends CurrencyIdentifierDto {
  @ApiProperty()
  @IsDefined()
  @IsBoolean()
  activo!: boolean;
}

export class CreateCurrencyDto extends CurrencyIdentifierDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  descripcion!: string;

  @ApiProperty({ required: false, example: true })
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
