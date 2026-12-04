import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CitaPsicologicaController } from './cita-psicologica.controller';
import { CitaPsicologicaService } from './cita-psicologica.service';
import { CitaPsicologica } from './entities/cita-psicologica.entity';
import { Estudiante } from '../estudiantes/entities/estudiante.entity';
import { Profesor } from '../profesor/entities/profesor.entity';
import { HorarioProfesor } from '../horario_profesor/entities/horario_profesor.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([CitaPsicologica, Estudiante, Profesor, HorarioProfesor]),
    // No importes ProfesoresModule, solo usa TypeOrm
  ],
  controllers: [CitaPsicologicaController],
  providers: [CitaPsicologicaService],
  exports: [CitaPsicologicaService],
})
export class CitaPsicologicaModule {}