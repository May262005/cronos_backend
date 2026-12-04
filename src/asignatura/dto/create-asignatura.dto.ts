import { IsString, IsOptional, IsNumber, IsHexColor, Min, IsArray } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateAsignaturaDto {
  @IsString()
  nombre!: string;

  @IsString()
  @IsOptional()
  abreviatura?: string;

  @IsString()
  @IsOptional()
  tipo?: string;

  // ✅ Ahora permitimos un arreglo de IDs de divisiones
  @IsArray()
  @IsNumber({}, { each: true })
  @IsOptional()
  @Type(() => Number)
  division_ids?: number[];

  @IsHexColor()
  @IsOptional()
  color_identificador?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  horas_semanales?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  duracion_bloque_horas_min?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  duracion_bloque_horas_max?: number;
}