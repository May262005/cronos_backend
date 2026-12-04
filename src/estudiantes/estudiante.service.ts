import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as XLSX from 'xlsx';
import { Estudiante } from './entities/estudiante.entity';
import { Usuario } from '../auth/entities/usuario.entity';
import { CreateEstudianteDto } from './dto/create-estudiantes.dto';
import { UpdateEstudianteDto } from './dto/update-estudiantes.dto';

const PASSWORD_DEFAULT_ESTUDIANTE = 'UTEQ123';

@Injectable()
export class EstudianteService {
  constructor(
    @InjectRepository(Estudiante)
    private readonly estudianteRepository: Repository<Estudiante>,

    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,
  ) {}

  // Crear estudiante y usuario
  async create(dto: CreateEstudianteDto): Promise<any> {
    const correoNormalizado = dto.correo_electronico.trim().toLowerCase();
    const usuarioExistente = await this.usuarioRepository.findOne({
      where: { correo_electronico: correoNormalizado },
    });
    if (usuarioExistente) {
      throw new ConflictException('Correo ya registrado');
    }

    const matriculaLimpia = dto.matricula.trim();
    const matriculaExistente = await this.estudianteRepository.findOne({
      where: { matricula: matriculaLimpia },
    });
    if (matriculaExistente) {
      throw new ConflictException('Matrícula ya registrada');
    }

    const passwordPersonalizada = (dto as any).password?.trim();
    const passwordInicial = passwordPersonalizada || PASSWORD_DEFAULT_ESTUDIANTE;
    const hashedPassword = await bcrypt.hash(passwordInicial, 10);

    const nuevoUsuario = this.usuarioRepository.create({
      nombre: dto.nombre.trim(),
      apellido_paterno: (dto.apellido_paterno || '').trim(),
      apellido_materno: (dto.apellido_materno || '').trim(),
      correo_electronico: correoNormalizado,
      contrasena: hashedPassword,
      rol: 'estudiante',
      debe_cambiar_contrasena: true,
    });
    const usuarioGuardado = await this.usuarioRepository.save(nuevoUsuario);

    const nuevoEstudiante = this.estudianteRepository.create({
      id_usuario: usuarioGuardado.id,
      id_grupo: dto.id_grupo,
      matricula: matriculaLimpia,
    });
    const estudianteGuardado = await this.estudianteRepository.save(nuevoEstudiante);

    return {
      id_estudiante: estudianteGuardado.id,
      nombre: `${usuarioGuardado.nombre} ${usuarioGuardado.apellido_paterno} ${usuarioGuardado.apellido_materno}`.trim(),
      correo: usuarioGuardado.correo_electronico,
      id_grupo: estudianteGuardado.id_grupo,
      matricula: estudianteGuardado.matricula,
      contrasena_temporal: passwordInicial,
      debe_cambiar_contrasena: true,
    };
  }

  // Obtener todos los estudiantes
  async findAll(): Promise<any[]> {
    const estudiantes = await this.estudianteRepository.find({
      relations: ['usuario', 'grupo'],
    });
    return estudiantes.map((e) => ({
      id_estudiante: e.id,
      nombre: `${e.usuario?.nombre ?? ''} ${e.usuario?.apellido_paterno ?? ''} ${e.usuario?.apellido_materno ?? ''}`.trim(),
      correo: e.usuario?.correo_electronico ?? '',
      id_grupo: e.id_grupo,
      matricula: e.matricula,
    }));
  }

  // Obtener un estudiante por ID
  async findOne(id: number): Promise<any> {
    const estudiante = await this.estudianteRepository.findOne({
      where: { id },
      relations: ['usuario', 'grupo'],
    });
    if (!estudiante) {
      throw new NotFoundException(`Estudiante con ID ${id} no encontrado`);
    }

    return {
      id_estudiante: estudiante.id,
      nombre: `${estudiante.usuario?.nombre ?? ''} ${estudiante.usuario?.apellido_paterno ?? ''} ${estudiante.usuario?.apellido_materno ?? ''}`.trim(),
      correo: estudiante.usuario?.correo_electronico ?? '',
      id_grupo: estudiante.id_grupo,
      matricula: estudiante.matricula,
    };
  }

  // Actualizar estudiante y usuario
  async update(id: number, dto: UpdateEstudianteDto): Promise<any> {
    const estudiante = await this.estudianteRepository.findOne({
      where: { id },
      relations: ['usuario'],
    });
    if (!estudiante) {
      throw new NotFoundException(`Estudiante con ID ${id} no encontrado`);
    }

    const usuarioData: Partial<Usuario> = {};
    if (dto.nombre !== undefined) usuarioData.nombre = dto.nombre.trim();
    if (dto.apellido_paterno !== undefined) {
      usuarioData.apellido_paterno = dto.apellido_paterno.trim();
    }
    if (dto.apellido_materno !== undefined) {
      usuarioData.apellido_materno = dto.apellido_materno.trim();
    }

    if (dto.correo_electronico) {
      const correoNormalizado = dto.correo_electronico.trim().toLowerCase();
      if (correoNormalizado !== estudiante.usuario?.correo_electronico) {
        const correoExistente = await this.usuarioRepository.findOne({
          where: { correo_electronico: correoNormalizado },
        });
        if (correoExistente) {
          throw new ConflictException('Correo ya en uso');
        }
        usuarioData.correo_electronico = correoNormalizado;
      }
    }

    const nuevaPassword = (dto as any).password?.trim();
    if (nuevaPassword) {
      usuarioData.contrasena = await bcrypt.hash(nuevaPassword, 10);
      usuarioData.debe_cambiar_contrasena = true;
    }

    if (Object.keys(usuarioData).length > 0) {
      await this.usuarioRepository.update(estudiante.id_usuario, usuarioData);
      estudiante.usuario = {
        ...estudiante.usuario,
        ...usuarioData,
      } as Usuario;
    }

    if (dto.id_grupo !== undefined) estudiante.id_grupo = dto.id_grupo;
    if (dto.matricula !== undefined) {
      const matriculaLimpia = dto.matricula.trim();
      if (matriculaLimpia !== estudiante.matricula) {
        const matriculaExistente = await this.estudianteRepository.findOne({
          where: { matricula: matriculaLimpia },
        });
        if (matriculaExistente) {
          throw new ConflictException('Matrícula ya en uso');
        }
      }
      estudiante.matricula = matriculaLimpia;
    }

    const estudianteActualizado = await this.estudianteRepository.save(estudiante);

    return {
      id_estudiante: estudianteActualizado.id,
      nombre: `${estudianteActualizado.usuario?.nombre ?? ''} ${estudianteActualizado.usuario?.apellido_paterno ?? ''} ${estudianteActualizado.usuario?.apellido_materno ?? ''}`.trim(),
      correo: estudianteActualizado.usuario?.correo_electronico ?? '',
      id_grupo: estudianteActualizado.id_grupo,
      matricula: estudianteActualizado.matricula,
    };
  }

  // Eliminar estudiante y usuario
  async remove(id: number): Promise<void> {
    const estudiante = await this.estudianteRepository.findOne({
      where: { id },
      relations: ['usuario'],
    });
    if (!estudiante) {
      throw new NotFoundException(`Estudiante con ID ${id} no encontrado`);
    }

    await this.estudianteRepository.delete(id);
    if (estudiante.id_usuario) {
      await this.usuarioRepository.delete(estudiante.id_usuario);
    }
  }

  // Generar plantilla Excel para alumnos
  async generarPlantillaExcel(): Promise<Buffer> {
    const filasEjemplo = [
      {
        nombre: 'Juan',
        apellido_paterno: 'Pérez',
        apellido_materno: 'López',
        correo_electronico: 'juan.perez@institucion.edu',
        matricula: '20230001',
        id_grupo: 1,
        password: '',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(filasEjemplo);
    worksheet['!cols'] = [
      { wch: 18 },
      { wch: 20 },
      { wch: 20 },
      { wch: 30 },
      { wch: 16 },
      { wch: 12 },
      { wch: 18 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Alumnos');

    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  // Importar alumnos desde archivo Excel / CSV
  async importarDesdeExcel(buffer: Buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const primeraHoja = workbook.SheetNames[0];
    const hoja = workbook.Sheets[primeraHoja];
    const filas = XLSX.utils.sheet_to_json<Record<string, any>>(hoja, {
      defval: '',
    });

    const detallesErrores: Array<{
      fila: number;
      nombre: string;
      matricula: string;
      correo: string;
      motivo: string;
    }> = [];

    let totalInsertados = 0;
    let omitidosPorDuplicado = 0;
    let omitidosPorDatosInvalidos = 0;

    for (let i = 0; i < filas.length; i++) {
      const filaActual = filas[i];
      const numeroFila = i + 2;

      const nombre = String(filaActual.nombre ?? filaActual.Nombre ?? '').trim();
      const apellido_paterno = String(
        filaActual.apellido_paterno ?? filaActual.Apellido_Paterno ?? '',
      ).trim();
      const apellido_materno = String(
        filaActual.apellido_materno ?? filaActual.Apellido_Materno ?? '',
      ).trim();
      const correo_electronico = String(
        filaActual.correo_electronico ??
          filaActual.correo ??
          filaActual.Correo ??
          '',
      ).trim();
      const matricula = String(
        filaActual.matricula ?? filaActual.Matricula ?? filaActual.matrícula ?? '',
      ).trim();
      const rawGrupo =
        filaActual.id_grupo ?? filaActual.grupo ?? filaActual.Grupo ?? '';
      const rawPassword = String(
        filaActual.password ?? filaActual.contraseña ?? '',
      ).trim();

      const nombreMostrar =
        [nombre, apellido_paterno, apellido_materno].filter(Boolean).join(' ') ||
        'Sin nombre';

      if (!nombre || !apellido_paterno || !correo_electronico || !matricula) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre: nombreMostrar,
          matricula,
          correo: correo_electronico,
          motivo:
            'Faltan campos obligatorios (nombre, apellido paterno, correo o matrícula)',
        });
        continue;
      }

      const id_grupo =
        rawGrupo !== '' && !Number.isNaN(Number(rawGrupo))
          ? Number(rawGrupo)
          : undefined;

      try {
        await this.create({
          nombre,
          apellido_paterno,
          apellido_materno,
          correo_electronico,
          matricula,
          ...(id_grupo !== undefined ? { id_grupo } : {}),
          ...(rawPassword ? { password: rawPassword } : {}),
        } as any);
        totalInsertados++;
      } catch (error: any) {
        const msg = String(error?.message || error?.response?.message || '');
        if (
          error?.status === 409 ||
          msg.toLowerCase().includes('duplicad') ||
          msg.toLowerCase().includes('registrad') ||
          msg.toLowerCase().includes('uso')
        ) {
          omitidosPorDuplicado++;
          detallesErrores.push({
            fila: numeroFila,
            nombre: nombreMostrar,
            matricula,
            correo: correo_electronico,
            motivo: msg || 'Registro duplicado',
          });
        } else {
          omitidosPorDatosInvalidos++;
          detallesErrores.push({
            fila: numeroFila,
            nombre: nombreMostrar,
            matricula,
            correo: correo_electronico,
            motivo: msg || 'Datos inválidos al crear alumno',
          });
        }
      }
    }

    return {
      totalFilasLeidas: filas.length,
      totalInsertados,
      omitidosPorDuplicado,
      omitidosPorDatosInvalidos,
      detallesErrores,
    };
  }
}