import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core'; 
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { GrupoModule } from './grupo/grupo.module';
import { AsignaturaModule } from './asignatura/asignatura.module';
import { DivisionModule } from './division/division.module';
import { EdificioModule } from './edificio/edificio.module';
import { TurnoModule } from './turno/turno.module';
import { PeriodoModule } from './periodo/periodo.module';
import { AulaModule } from './aula/aula.module';
import { HorarioProfesorModule } from './horario_profesor/horario_profesor.module';
import { ProfesorModule } from './profesor/profesor.module';
import { AuthModule } from './auth/auth.module';
import { EstudianteModule } from './estudiantes/estudiante.module';
import { UsuarioModule } from './usuario/usuario.module';
import {HorarioProfesorAsignaturaModule} from './horario-profesor-asignatura/horario-profesor-asignatura.module';
import {ProfesorAsignaturaGrupoModule} from './profesor-asignatura-grupo/profesor-asignatura-grupo.module';
import {ProfesorAsignaturaModule} from './profesor_asignatura/profesor_asignatura.module'
import { ProfesorAulaModule } from './profesor_aula/profesor-aula.module';
import { CitaPsicologicaModule } from './cita-psicologica/cita-psicologica.module';
import { AsesoriasModule } from './asesorias/asesorias.module';
import { AsignacionAcademicaModule } from './asignacion_academica/asignacion-academica.module';

@Module({
  imports: [
    // Módulo de configuración global (.env)
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    
    // Configuración de Limitación de Velocidad (Throttler)
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // Tiempo de vida (1 minuto)
        limit: 100,  // 10 solicitudes por minuto
      },
    ]),

    // Configuración Asíncrona de TypeORM (para usar DATABASE_URL de Railway)
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres', // Asegúrate de que este sea tu driver (ej: 'mysql')
        url: configService.get<string>('DATABASE_URL'), // Lee la URL completa
        
        // Carga automáticamente todas las entidades que has definido
        autoLoadEntities: true, 
        
        // Se recomienda mantener en 'false' y usar migraciones
        synchronize: false, 

        // Configuración SSL/TLS (Necesario para Railway/Postgres en producción)
        ssl: process.env.NODE_ENV === 'production' ? {
            rejectUnauthorized: false,
        } : false,

      }),
      inject: [ConfigService],
    }),
    
    // Módulos de la Aplicación
    ProfesorModule,
    EstudianteModule,
    DivisionModule,
    EdificioModule,
    TurnoModule,
    PeriodoModule,
    AsignaturaModule,
    GrupoModule,
    AulaModule,
    HorarioProfesorModule,
    AuthModule, 
    UsuarioModule,
    HorarioProfesorAsignaturaModule,
    ProfesorAsignaturaGrupoModule,
    ProfesorAsignaturaModule,
    ProfesorAulaModule,
    CitaPsicologicaModule,
    AsesoriasModule,
    AsignacionAcademicaModule,

  ],
  controllers: [],
  providers: [
    // Aplicación Global de la Guarda (Guard) de Limitación de Velocidad
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    // Si usas JWT, aquí iría el APP_GUARD para AuthGuard('jwt')
  ],
})
export class AppModule {}