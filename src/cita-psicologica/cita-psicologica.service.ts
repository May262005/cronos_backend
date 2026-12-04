import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CitaPsicologica, EstadoCita } from './entities/cita-psicologica.entity';
import { CreateCitaPsicologicaDto } from './dto/create-cita-psicologica.dto';
import { Estudiante } from '../estudiantes/entities/estudiante.entity';
import { Profesor } from '../profesor/entities/profesor.entity';
import { HorarioProfesor } from '../horario_profesor/entities/horario_profesor.entity';

@Injectable()
export class CitaPsicologicaService {
  private readonly horasBase = [
    '09:00',
    '10:00',
    '11:00',
    '12:00',
    '14:00',
    '15:00',
    '16:00',
    '17:00',
  ];

  constructor(
    @InjectRepository(CitaPsicologica)
    private readonly repo: Repository<CitaPsicologica>,

    @InjectRepository(Estudiante)
    private readonly estudianteRepo: Repository<Estudiante>,

    @InjectRepository(Profesor)
    private readonly profesorRepo: Repository<Profesor>,

    @InjectRepository(HorarioProfesor)
    private readonly horarioProfesorRepo: Repository<HorarioProfesor>,
  ) {}

  async findAll() {
    const citas = await this.repo.find({
      order: { fecha_cita: 'DESC' },
      relations: [
        'estudiante',
        'estudiante.usuario',
        'estudiante.grupo',
        'profesor',
        'profesor.usuario',
      ],
    });

    return citas.map((cita) => ({
      id: cita.id,
      fecha: cita.fecha_cita,
      fecha_cita: cita.fecha_cita,
      hora_cita: cita.hora_cita || this.formatHora(cita.fecha_cita),
      motivo_consulta: cita.motivo_consulta,
      estado: cita.estado,
      id_estudiante: cita.id_estudiante,
      id_profesor: cita.id_profesor,
      estudiante: cita.estudiante
        ? {
            id: cita.estudiante.id,
            usuario: cita.estudiante.usuario
              ? {
                  nombre: cita.estudiante.usuario.nombre,
                  apellido_paterno: cita.estudiante.usuario.apellido_paterno,
                  apellido_materno: cita.estudiante.usuario.apellido_materno,
                }
              : null,
            grupo: cita.estudiante.grupo
              ? {
                  nombre: cita.estudiante.grupo.nombre,
                }
              : null,
          }
        : null,
      profesor: cita.profesor
        ? {
            id: cita.profesor.id,
            usuario: cita.profesor.usuario
              ? {
                  nombre: cita.profesor.usuario.nombre,
                  apellido_paterno: cita.profesor.usuario.apellido_paterno,
                  apellido_materno: cita.profesor.usuario.apellido_materno,
                }
              : null,
          }
        : null,
    }));
  }

  // 0 = Domingo, 1 = Lunes, 2 = Martes, 3 = Miércoles, 4 = Jueves, 5 = Viernes, 6 = Sábado
  private obtenerDiaSemana(fechaStr: string): number {
    const [year, month, day] = fechaStr.split('-').map(Number);
    const fecha = new Date(year, (month || 1) - 1, day || 1);
    return fecha.getDay();
  }

  async getHorariosDisponibles(idProfesor: number, fecha: string): Promise<string[]> {
    const diaNumero = this.obtenerDiaSemana(fecha);

    const horariosConfigurados = await this.horarioProfesorRepo
      .createQueryBuilder('hp')
      .where('hp.id_profesor = :idProfesor', { idProfesor })
      .andWhere('hp.dia = :dia', { dia: diaNumero })
      .getMany();

    let horasCandidatas: string[];

    if (horariosConfigurados.length === 0) {
      horasCandidatas = [...this.horasBase];
    } else {
      horasCandidatas = horariosConfigurados
        .filter((h) => Boolean(h.disponible))
        .map((h) => String(h.hora).substring(0, 5));
    }

    if (horasCandidatas.length === 0) {
      return [];
    }

    const inicioDia = new Date(`${fecha}T00:00:00.000`);
    const finDia = new Date(`${fecha}T23:59:59.999`);

    const citasOcupadas = await this.repo
      .createQueryBuilder('cita')
      .where('cita.id_profesor = :idProfesor', { idProfesor })
      .andWhere('cita.estado != :cancelada', { cancelada: EstadoCita.CANCELADA })
      .andWhere('cita.fecha_cita >= :inicioDia AND cita.fecha_cita <= :finDia', {
        inicioDia,
        finDia,
      })
      .getMany();

    const horasOcupadas = new Set(
      citasOcupadas.map((cita) => this.formatHora(cita.fecha_cita)),
    );

    return Array.from(
      new Set(horasCandidatas.filter((hora) => !horasOcupadas.has(hora))),
    ).sort();
  }

  async createDirect(idEstudianteDirecto: number, dto: CreateCitaPsicologicaDto) {
    console.log('=== CREANDO CITA PSICOLÓGICA ===');
    console.log('ID Estudiante directo (id_rol):', idEstudianteDirecto);

    const estudiante = await this.estudianteRepo.findOne({
      where: { id: idEstudianteDirecto },
      relations: ['usuario', 'grupo'],
    });

    if (!estudiante) {
      throw new NotFoundException(`No se encontró el estudiante con ID: ${idEstudianteDirecto}`);
    }

    const profesor = await this.profesorRepo.findOne({
      where: { id: dto.id_profesor, es_psicologo: true },
      relations: ['usuario'],
    });

    if (!profesor) {
      throw new ForbiddenException('El profesor seleccionado no es un psicólogo habilitado.');
    }

    const fechaObj = new Date(dto.fecha_cita);
    const horaCita = dto.hora_cita || this.formatHora(fechaObj);

    const nueva = this.repo.create({
      id_estudiante: estudiante.id,
      id_profesor: profesor.id,
      fecha_cita: fechaObj,
      hora_cita: horaCita,
      motivo_consulta: dto.motivo_consulta,
      estado: EstadoCita.PENDIENTE,
    });

    return await this.repo.save(nueva);
  }

  async create(idUsuarioToken: number, dto: CreateCitaPsicologicaDto) {
    const estudiante = await this.estudianteRepo.findOne({
      where: { id_usuario: idUsuarioToken },
      relations: ['usuario', 'grupo'],
    });

    if (!estudiante) {
      throw new NotFoundException('No eres un estudiante registrado en el sistema.');
    }

    const profesor = await this.profesorRepo.findOne({
      where: { id: dto.id_profesor, es_psicologo: true },
      relations: ['usuario'],
    });

    if (!profesor) {
      throw new ForbiddenException('El profesor seleccionado no es un psicólogo habilitado.');
    }

    const fechaObj = new Date(dto.fecha_cita);
    const horaCita = dto.hora_cita || this.formatHora(fechaObj);

    const nueva = this.repo.create({
      id_estudiante: estudiante.id,
      id_profesor: profesor.id,
      fecha_cita: fechaObj,
      hora_cita: horaCita,
      motivo_consulta: dto.motivo_consulta,
      estado: EstadoCita.PENDIENTE,
    });

    return await this.repo.save(nueva);
  }

  async findByStudentId(idEstudiante: number) {
    console.log('=== BUSCANDO CITAS POR ID ESTUDIANTE DIRECTO ===');
    console.log('ID Estudiante (id_rol):', idEstudiante);

    const citas = await this.repo.find({
      where: { id_estudiante: idEstudiante },
      order: { fecha_cita: 'DESC' },
      relations: ['profesor', 'profesor.usuario'],
    });

    return citas.map((cita) => ({
      id: cita.id,
      fecha_cita: cita.fecha_cita,
      hora_cita: cita.hora_cita || this.formatHora(cita.fecha_cita),
      motivo_consulta: cita.motivo_consulta,
      estado: cita.estado,
      display_psicologo: cita.profesor?.usuario
        ? `${cita.profesor.usuario.nombre || ''} ${cita.profesor.usuario.apellido_paterno || ''}`.trim()
        : 'Psicólogo',
      id_profesor: cita.id_profesor,
    }));
  }

  async findAllByUserId(userId: number, role: 'estudiante' | 'profesor') {
    let citas: CitaPsicologica[] = [];

    if (role === 'estudiante') {
      const estudiante = await this.estudianteRepo.findOne({
        where: { id_usuario: userId },
      });

      if (!estudiante) {
        return [];
      }

      citas = await this.repo.find({
        where: { id_estudiante: estudiante.id },
        order: { fecha_cita: 'DESC' },
        relations: [
          'estudiante',
          'estudiante.usuario',
          'estudiante.grupo',
          'profesor',
          'profesor.usuario',
        ],
      });
    } else if (role === 'profesor') {
      citas = await this.repo.find({
        where: { id_profesor: userId },
        order: { fecha_cita: 'DESC' },
        relations: [
          'estudiante',
          'estudiante.usuario',
          'estudiante.grupo',
          'profesor',
          'profesor.usuario',
        ],
      });
    }

    console.log(`📊 Encontradas ${citas.length} citas para ${role} con ID ${userId}`);

    return citas.map((cita) => ({
      id: cita.id,
      fecha_cita: cita.fecha_cita,
      hora_cita: cita.hora_cita || this.formatHora(cita.fecha_cita),
      motivo_consulta: cita.motivo_consulta,
      estado: cita.estado,
      id_estudiante: cita.id_estudiante,
      id_profesor: cita.id_profesor,
      estudiante: cita.estudiante
        ? {
            id: cita.estudiante.id,
            usuario: cita.estudiante.usuario
              ? {
                  nombre: cita.estudiante.usuario.nombre,
                  apellido_paterno: cita.estudiante.usuario.apellido_paterno,
                  apellido_materno: cita.estudiante.usuario.apellido_materno,
                }
              : null,
            grupo: cita.estudiante.grupo
              ? {
                  nombre: cita.estudiante.grupo.nombre,
                }
              : null,
          }
        : null,
      profesor: cita.profesor
        ? {
            id: cita.profesor.id,
            usuario: cita.profesor.usuario
              ? {
                  nombre: cita.profesor.usuario.nombre,
                  apellido_paterno: cita.profesor.usuario.apellido_paterno,
                  apellido_materno: cita.profesor.usuario.apellido_materno,
                }
              : null,
          }
        : null,
    }));
  }

  private formatHora(fecha: Date): string {
    if (!fecha) return '';
    const date = new Date(fecha);
    const horas = date.getHours().toString().padStart(2, '0');
    const minutos = date.getMinutes().toString().padStart(2, '0');
    return `${horas}:${minutos}`;
  }

  async updateEstado(id: number, estado: 'finalizada' | 'rechazada' | 'pendiente') {
    const cita = await this.repo.findOne({
      where: { id },
    });

    if (!cita) {
      throw new NotFoundException(`Cita con ID ${id} no encontrada.`);
    }

    if (estado === 'finalizada') {
      cita.estado = EstadoCita.FINALIZADA;
    } else if (estado === 'rechazada') {
      cita.estado = EstadoCita.RECHAZADA;
    } else if (estado === 'pendiente') {
      cita.estado = EstadoCita.PENDIENTE;
    } else {
      throw new BadRequestException(`Estado no válido: ${estado}`);
    }

    return await this.repo.save(cita);
  }

  async eliminar(id: number) {
    const cita = await this.repo.findOne({ where: { id } });

    if (!cita) {
      throw new NotFoundException(`Cita con ID ${id} no encontrada.`);
    }

    await this.repo.delete(id);
    return { message: 'Cita eliminada correctamente' };
  }
}