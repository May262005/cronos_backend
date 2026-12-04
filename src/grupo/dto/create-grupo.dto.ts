// src/grupo/dto/create-grupo.dto.ts

import { IsString, IsNotEmpty, IsInt, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateGrupoDto {
  // 1. Clave Foránea: Turno (FK)
  @ApiProperty({ description: 'ID del turno al que pertenece el grupo (ej: Matutino, Vespertino).' })
  @IsNotEmpty({ message: 'El ID del turno es obligatorio.' })
  @IsInt({ message: 'El ID del turno debe ser un número entero.' })
  id_turno!: number;

  // 2. Clave Foránea: División (FK)
  @ApiProperty({ description: 'ID de la división a la que pertenece el grupo.' })
  @IsNotEmpty({ message: 'El ID de la división es obligatorio.' })
  @IsInt({ message: 'El ID de la división debe ser un número entero.' })
  id_division!: number;

  // 3. Clave Foránea: Tutor/Profesor (FK)
  @ApiProperty({ description: 'ID del profesor asignado como tutor del grupo.', required: false })
  @IsOptional()
  @IsInt({ message: 'El ID del tutor debe ser un número entero.' })
  tutor_id?: number;

  // 4. Nombre
  @ApiProperty({ description: 'Nombre del grupo (ej: 1IC1).' })
  @IsNotEmpty()
  @IsString()
  nombre!: string;

  // 5. Abreviatura
  @ApiProperty({ description: 'Abreviatura del grupo.' })
  @IsOptional()
  @IsString()
  abreviatura?: string;

  // 6. Grado
  @ApiProperty({ description: 'Grado o año del grupo.' })
  @IsOptional()
  @IsString()
  grado?: string;

  // 7. Color Identificador
  @ApiProperty({ description: 'Código de color para identificación visual (ej: #FF5733).' })
  @IsOptional()
  @IsString()
  color_identificador?: string;
}