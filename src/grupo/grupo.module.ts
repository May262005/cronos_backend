// src/grupo/grupo.module.ts

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GrupoService } from './grupo.service';
import { GrupoController } from './grupo.controller';
import { Grupo } from './entities/grupo.entity';
import { Division } from '../division/entities/division.entity';
import { Turno } from '../turno/entities/turno.entity';
import { Profesor } from '../profesor/entities/profesor.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Grupo, Division, Turno, Profesor]),
  ],
  controllers: [GrupoController],
  providers: [GrupoService],
  exports: [GrupoService, TypeOrmModule],
})
export class GrupoModule {}