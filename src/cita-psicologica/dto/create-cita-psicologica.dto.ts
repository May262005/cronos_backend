import { IsNotEmpty, IsNumber, IsString, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCitaPsicologicaDto {
  @Type(() => Number)
  @IsNumber()
  @IsNotEmpty()
  @Min(1)
  id_profesor!: number;

  @IsString()
  @IsNotEmpty()
  fecha_cita!: string;

  @IsString()
  @IsOptional()
  hora_cita?: string;

  @IsString()
  @IsOptional()
  motivo_consulta?: string;

  @Type(() => Number)
  @IsNumber()
  @IsNotEmpty()
  id_estudiante!: number;
}