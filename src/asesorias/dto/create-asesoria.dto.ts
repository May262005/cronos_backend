import {
  IsNotEmpty,
  IsNumber,
  IsString,
  IsDateString,
  Min,
  MaxLength,
  IsOptional,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateAsesoriaDto {
  @Type(() => Number)
  @IsNumber()
  @IsNotEmpty()
  @Min(1)
  id_profesor!: number;

  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  @Min(1)
  id_asignatura?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  tema_duda!: string;

  @IsDateString()
  @IsNotEmpty()
  fecha_asesoria!: string;

  @IsString()
  @IsNotEmpty()
  hora_asesoria!: string;

  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  id_estudiante?: number;
}