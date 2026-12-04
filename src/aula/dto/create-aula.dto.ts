// src/aula/dto/create-aula.dto.ts

import { IsString, IsNotEmpty, IsInt, Min, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateAulaDto {
  @ApiProperty({ description: 'ID del edificio al que pertenece el aula (int4)' })
  @IsNotEmpty({ message: 'El ID del edificio es obligatorio.' })
  @IsInt({ message: 'El ID del edificio debe ser un número entero.' })
  id_edificio!: number;

  @ApiProperty({ description: 'Nombre del aula (ej: Aula Magna)' })
  @IsNotEmpty()
  @IsString()
  nombre!: string;

  @ApiProperty({ description: 'Abreviatura corta del aula (ej: AM)' })
  @IsOptional()
  @IsString()
  abreviatura?: string;

  @ApiProperty({ description: 'Ubicación dentro del edificio (ej: 2do piso, ala sur)' })
  @IsOptional()
  @IsString()
  ubicacion?: string;

  @ApiProperty({ description: 'Capacidad máxima de estudiantes (int4)' })
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  capacidad!: number;
}