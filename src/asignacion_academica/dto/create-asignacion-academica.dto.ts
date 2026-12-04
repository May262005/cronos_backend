import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateAsignacionAcademicaDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id_profesor!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  id_asignatura!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  id_periodo!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id_grupo?: number;

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  id_grupos?: number[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id_aula?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  horas_semanales?: number | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}