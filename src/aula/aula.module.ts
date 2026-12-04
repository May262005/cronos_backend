// src/aula/aula.module.ts

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AulaService } from './aula.service';
import { AulaController } from './aula.controller';
import { Aula } from './entities/aula.entity';
import { Edificio } from '../edificio/entities/edificio.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Aula, Edificio]),
  ],
  controllers: [AulaController],
  providers: [AulaService],
  exports: [TypeOrmModule],
})
export class AulaModule {}