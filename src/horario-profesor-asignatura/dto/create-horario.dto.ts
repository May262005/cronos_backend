import { IsInt, IsString, IsNotEmpty, IsOptional, IsBoolean } from 'class-validator';

export class CreateHorarioDto {
  @IsInt()
  id_asignacion_academica!: number;

  @IsInt()
  @IsOptional()
  id_aula?: number | null;

  @IsInt()
  id_grupo!: number;

  @IsInt()
  dia!: number;

  @IsString()
  @IsNotEmpty()
  hora!: string; // formato HH:mm:ss

  @IsBoolean()
  @IsOptional()
  publicado?: boolean;
}