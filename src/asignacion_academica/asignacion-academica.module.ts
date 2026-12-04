import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AsignacionAcademica } from './entities/asignacion-academica.entity';
import { AsignacionAcademicaController } from './asignacion-academica.controller';
import { AsignacionAcademicaService } from './asignacion-academica.service';
import { Profesor } from '../profesor/entities/profesor.entity';
import { Asignatura } from '../asignatura/entities/asignatura.entity';
import { Periodo } from '../periodo/entities/periodo.entity';
import { Grupo } from '../grupo/entities/grupo.entity';
import { Aula } from '../aula/entities/aula.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AsignacionAcademica,
      Profesor,
      Asignatura,
      Periodo,
      Grupo,
      Aula,
    ]),
  ],
  controllers: [AsignacionAcademicaController],
  providers: [AsignacionAcademicaService],
  exports: [AsignacionAcademicaService],
})
export class AsignacionAcademicaModule {}