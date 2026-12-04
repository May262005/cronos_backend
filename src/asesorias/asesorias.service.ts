import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Asesoria, EstadoAsesoria } from './entities/asesoria.entity';
import { CreateAsesoriaDto } from './dto/create-asesoria.dto';
import { Estudiante } from '../estudiantes/entities/estudiante.entity';
import { Profesor } from '../profesor/entities/profesor.entity';

@Injectable()
export class AsesoriasService {
  constructor(
    @InjectRepository(Asesoria)
    private readonly asesoriaRepo: Repository<Asesoria>,
    @InjectRepository(Estudiante)
    private readonly estudianteRepo: Repository<Estudiante>,
    @InjectRepository(Profesor)
    private readonly profesorRepo: Repository<Profesor>,
  ) {}

  async findAll() {
    const asesorias = await this.asesoriaRepo.find({
      order: {
        fecha_asesoria: 'DESC',
        hora_asesoria: 'DESC',
      },
    });

    return asesorias.map((asesoria) => ({
      id: asesoria.id,
      fecha: asesoria.fecha_asesoria,
      fecha_asesoria: asesoria.fecha_asesoria,
      hora: asesoria.hora_asesoria ? asesoria.hora_asesoria.substring(0, 5) : '',
      asunto: asesoria.tema_duda,
      status: asesoria.estado,
      estado: asesoria.estado,
    }));
  }

  async create(idEstudianteDirecto: number, dto: CreateAsesoriaDto) {
    console.log('=== CREANDO ASESORÍA ===');
    console.log('ID Estudiante directo (id_rol):', idEstudianteDirecto);

    // Buscar estudiante por ID DIRECTO (no por id_usuario)
    const estudiante = await this.estudianteRepo.findOne({
      where: { id: idEstudianteDirecto },
    });

    console.log('Estudiante encontrado:', estudiante);

    if (!estudiante) {
      throw new NotFoundException(`No se encontró el estudiante con ID: ${idEstudianteDirecto}`);
    }

    const profesor = await this.profesorRepo.findOne({
      where: { id: dto.id_profesor },
    });

    if (!profesor) {
      throw new NotFoundException('El profesor seleccionado no existe.');
    }

    // Verificar duplicados
    const asesoriaExistente = await this.asesoriaRepo.findOne({
      where: {
        id_estudiante: estudiante.id,
        fecha_asesoria: dto.fecha_asesoria,
        hora_asesoria: dto.hora_asesoria,
        estado: EstadoAsesoria.PENDIENTE,
      },
    });

    if (asesoriaExistente) {
      throw new BadRequestException('Ya tienes una asesoría agendada en esta fecha y hora.');
    }

    const nuevaAsesoria = this.asesoriaRepo.create({
      id_estudiante: estudiante.id,
      id_profesor: dto.id_profesor,
      ...(dto.id_asignatura !== undefined ? { id_asignatura: dto.id_asignatura } : {}),
      tema_duda: dto.tema_duda,
      fecha_asesoria: dto.fecha_asesoria,
      hora_asesoria: dto.hora_asesoria,
      estado: EstadoAsesoria.PENDIENTE,
    });

    console.log('Asesoría a guardar:', nuevaAsesoria);

    const saved = await this.asesoriaRepo.save(nuevaAsesoria);
    console.log('Asesoría guardada con ID:', saved.id);

    return this.asesoriaRepo.findOne({
      where: { id: saved.id },
      relations: ['profesor', 'profesor.usuario'],
    });
  }

  // Buscar por ID DIRECTO del estudiante (id_rol)
  async findByStudentId(idEstudiante: number) {
    console.log('=== BUSCANDO ASESORÍAS POR ID ESTUDIANTE ===');
    console.log('ID Estudiante (id_rol):', idEstudiante);

    const asesorias = await this.asesoriaRepo.find({
      where: { id_estudiante: idEstudiante },
      relations: ['profesor', 'profesor.usuario'],
      order: { fecha_asesoria: 'DESC', hora_asesoria: 'DESC' },
    });

    console.log('Asesorías encontradas:', asesorias.length);

    return asesorias.map((asesoria) => {
      const usuario = asesoria.profesor?.usuario;
      let nombreProfesor = 'Docente no disponible';

      if (usuario) {
        const nombre = usuario.nombre || '';
        const apellidoPaterno = usuario.apellido_paterno || '';
        const apellidoMaterno = usuario.apellido_materno || '';
        nombreProfesor = `${nombre} ${apellidoPaterno} ${apellidoMaterno}`.trim();
        if (nombreProfesor === '') nombreProfesor = 'Docente';
      }

      return {
        id: asesoria.id,
        display_profe: nombreProfesor,
        display_materia: 'Asesoría',
        tema_duda: asesoria.tema_duda,
        fecha_asesoria: asesoria.fecha_asesoria,
        hora_asesoria: asesoria.hora_asesoria ? asesoria.hora_asesoria.substring(0, 5) : '',
        estado: asesoria.estado,
      };
    });
  }

  async findByProfessor(idProfesor: number) {
    console.log('Buscando asesorías para profesor ID:', idProfesor);

    const asesorias = await this.asesoriaRepo.find({
      where: { id_profesor: idProfesor },
      relations: ['estudiante', 'estudiante.usuario'],
      order: {
        fecha_asesoria: 'ASC',
        hora_asesoria: 'ASC',
      },
    });

    console.log('Asesorías encontradas:', asesorias.length);

    return asesorias.map((asesoria) => {
      const usuario = asesoria.estudiante?.usuario;
      let nombreCompleto = 'Nombre no disponible';

      if (usuario) {
        const nombre = usuario.nombre || '';
        const apellidoPaterno = usuario.apellido_paterno || '';
        const apellidoMaterno = usuario.apellido_materno || '';
        nombreCompleto = `${nombre} ${apellidoPaterno} ${apellidoMaterno}`.trim();
        if (nombreCompleto === '') nombreCompleto = 'Estudiante';
      }

      return {
        id: asesoria.id,
        alumno_nombre: nombreCompleto,
        fecha: asesoria.fecha_asesoria,
        hora: asesoria.hora_asesoria.substring(0, 5),
        asunto: asesoria.tema_duda,
        status: asesoria.estado,
        asignatura: 'Asesoría',
      };
    });
  }

  async getHorariosDisponibles(idProfesor: number, fecha: string) {
    console.log('Consultando horarios para profesor:', idProfesor, 'fecha:', fecha);

    const asesoriasOcupadas = await this.asesoriaRepo.find({
      where: {
        id_profesor: idProfesor,
        fecha_asesoria: fecha,
        estado: EstadoAsesoria.PENDIENTE,
      },
    });

    const horariosOcupados = asesoriasOcupadas.map((a) => a.hora_asesoria.substring(0, 5));
    const todosHorarios = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'];

    const disponibles = todosHorarios.filter((h) => !horariosOcupados.includes(h));
    console.log('Horarios disponibles:', disponibles);

    return disponibles;
  }

  async marcarComoCompletada(id: number) {
    const asesoria = await this.asesoriaRepo.findOne({ where: { id } });

    if (!asesoria) {
      throw new NotFoundException('Asesoría no encontrada');
    }

    asesoria.estado = EstadoAsesoria.COMPLETADA;
    return await this.asesoriaRepo.save(asesoria);
  }

  async eliminar(id: number) {
    const asesoria = await this.asesoriaRepo.findOne({ where: { id } });

    if (!asesoria) {
      throw new NotFoundException('Asesoría no encontrada');
    }

    await this.asesoriaRepo.remove(asesoria);
    return { message: 'Asesoría eliminada correctamente' };
  }
}