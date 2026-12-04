import {
  Injectable, NotFoundException, ConflictException, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as XLSX from 'xlsx';
import * as ExcelJS from 'exceljs';
import { Profesor } from './entities/profesor.entity';
import { Usuario } from '../auth/entities/usuario.entity';
import { Division } from '../division/entities/division.entity';
import { Turno } from '../turno/entities/turno.entity';
import { CreateProfesorDto } from './dto/create-profesor.dto';
import { UpdateProfesorDto } from './dto/update-profesor.dto';

export const PASSWORD_DEFAULT_PROFESOR = '12345678';

export interface AdminContext {
  id: number;
  rol: string;
  id_division?: number | null;
  id_turno?: number | null;
}

function esCoordinador(ctx: AdminContext): boolean {
  return ctx.rol === 'admin' && ctx.id_division != null && ctx.id_turno != null;
}

@Injectable()
export class ProfesorService {
  constructor(
    @InjectRepository(Profesor) private readonly profesorRepository: Repository<Profesor>,
    @InjectRepository(Usuario) private readonly usuarioRepository: Repository<Usuario>,
    @InjectRepository(Division) private readonly divisionRepository: Repository<Division>,
    @InjectRepository(Turno) private readonly turnoRepository: Repository<Turno>,
  ) {}

  private validarAcceso(profesor: Profesor, ctx: AdminContext) {
    if (!esCoordinador(ctx)) return;
    if (profesor.id_division !== ctx.id_division) {
      throw new ForbiddenException('No tienes permiso sobre este profesor (fuera de tu división).');
    }
    const tieneTurno = profesor.turnos?.some(t => t.id === ctx.id_turno);
    if (!tieneTurno) {
      throw new ForbiddenException('No tienes permiso sobre este profesor (fuera de tu turno).');
    }
  }

  private filtroAlcance(ctx: AdminContext): Record<string, any> {
    return esCoordinador(ctx) ? { id_division: ctx.id_division } : {};
  }

  async findAllPsicologos(ctx: AdminContext): Promise<Profesor[]> {
    return this.profesorRepository.find({
      where: { es_psicologo: true, ...this.filtroAlcance(ctx) },
      relations: ['usuario', 'division', 'turnos'],
    });
  }

  async create(dto: CreateProfesorDto, ctx: AdminContext): Promise<Profesor> {
    const id_division = esCoordinador(ctx) ? ctx.id_division! : dto.id_division ?? null;
    const idsTurnos = esCoordinador(ctx) ? [ctx.id_turno!] : dto.id_turnos || [];
    const correoNormalizado = dto.correo_electronico.trim().toLowerCase();

    const existente = await this.usuarioRepository.findOne({
      where: { correo_electronico: correoNormalizado },
    });
    if (existente) throw new ConflictException('El correo electrónico ya está registrado');

    const hashedPassword = await bcrypt.hash(PASSWORD_DEFAULT_PROFESOR, 10);
    const nuevoUsuario = this.usuarioRepository.create({
      nombre: dto.nombre.trim(),
      apellido_paterno: (dto.apellido_paterno || '').trim(),
      apellido_materno: (dto.apellido_materno || '').trim(),
      correo_electronico: correoNormalizado,
      contrasena: hashedPassword,
      rol: 'profesor',
      debe_cambiar_contrasena: true,
    });
    const usuarioGuardado = await this.usuarioRepository.save(nuevoUsuario);

    const abreviatura = `${dto.nombre.trim().charAt(0)}${(dto.apellido_paterno || 'X').trim().charAt(0)}${(dto.apellido_materno || 'X').trim().charAt(0)}`.toUpperCase();

    const turnosAsignados = idsTurnos.length > 0
      ? await this.turnoRepository.findBy({ id: In(idsTurnos) })
      : [];

    const nuevoProfesor = this.profesorRepository.create({
      id_usuario: usuarioGuardado.id,
      abreviatura_nombre: abreviatura,
      color_calendario: dto.color_calendario || '#3ABEF9',
      telefono: dto.telefono,
      titulo: dto.titulo,
      es_psicologo: dto.es_psicologo || false,
      id_division,
      turnos: turnosAsignados,
    });

    return this.profesorRepository.save(nuevoProfesor);
  }

  async update(id: number, dto: UpdateProfesorDto, ctx: AdminContext): Promise<Profesor> {
    const profesor = await this.profesorRepository.findOne({
      where: { id },
      relations: ['usuario', 'turnos'],
    });
    if (!profesor) throw new NotFoundException(`Profesor no encontrado.`);
    this.validarAcceso(profesor, ctx);

    if (esCoordinador(ctx) && dto.id_division && dto.id_division !== ctx.id_division) {
      throw new ForbiddenException('No puedes cambiar la división del profesor.');
    }

    if (dto.id_turnos !== undefined) {
      if (esCoordinador(ctx) && (dto.id_turnos.length !== 1 || dto.id_turnos[0] !== ctx.id_turno)) {
        throw new ForbiddenException('No puedes cambiar el turno del profesor.');
      }
      profesor.turnos = dto.id_turnos.length > 0
        ? await this.turnoRepository.findBy({ id: In(dto.id_turnos) })
        : [];
    }

    if (dto.nombre || dto.correo_electronico || dto.apellido_paterno || dto.apellido_materno) {
      const correoNormalizado = dto.correo_electronico?.trim().toLowerCase();
      if (correoNormalizado && correoNormalizado !== profesor.usuario.correo_electronico) {
        const existe = await this.usuarioRepository.findOne({ where: { correo_electronico: correoNormalizado } });
        if (existe) throw new ConflictException('El correo ya está en uso');
      }
      await this.usuarioRepository.update(profesor.id_usuario, {
        ...(dto.nombre && { nombre: dto.nombre.trim() }),
        ...(dto.apellido_paterno !== undefined && { apellido_paterno: dto.apellido_paterno.trim() }),
        ...(dto.apellido_materno !== undefined && { apellido_materno: dto.apellido_materno.trim() }),
        ...(correoNormalizado && { correo_electronico: correoNormalizado }),
      });
    }

    if (dto.telefono !== undefined) profesor.telefono = dto.telefono;
    if (dto.titulo !== undefined) profesor.titulo = dto.titulo;
    if (dto.es_psicologo !== undefined) profesor.es_psicologo = dto.es_psicologo;
    if (dto.id_division !== undefined) profesor.id_division = dto.id_division;
    if (dto.color_calendario) profesor.color_calendario = dto.color_calendario;

    if (dto.nombre || dto.apellido_paterno || dto.apellido_materno) {
      const nombre = (dto.nombre || profesor.usuario.nombre).trim();
      const ap = (dto.apellido_paterno || profesor.usuario.apellido_paterno || 'X').trim();
      const am = (dto.apellido_materno || profesor.usuario.apellido_materno || 'X').trim();
      profesor.abreviatura_nombre = `${nombre.charAt(0)}${ap.charAt(0)}${am.charAt(0)}`.toUpperCase();
    }

    return this.profesorRepository.save(profesor);
  }

  async importarDesdeExcel(buffer: Buffer, ctx: AdminContext) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const filas: any[] = XLSX.utils.sheet_to_json(sheet);

    let totalInsertados = 0;
    let omitidosPorCorreoDuplicado = 0;
    let omitidosPorPermiso = 0;
    let omitidosPorDatosInvalidos = 0;
    const detallesErrores: { fila: number; nombre: string; correo: string; motivo: string }[] = [];

    for (let i = 0; i < filas.length; i++) {
      const fila = filas[i];
      const numeroFilaExcel = i + 2;

      const nombre = fila['Nombre'] || fila['nombre'];
      const correo_electronico = (fila['Correo'] || fila['correo_electronico'] || '').toString().trim().toLowerCase();
      const nombreDivision = (fila['Division'] || fila['division'] || '').toString().trim();

      const nombreTurno1 = (fila['Turno 1'] || fila['turno1'] || '').toString().trim();
      const nombreTurno2 = (fila['Turno 2'] || fila['turno2'] || '').toString().trim();
      const nombreTurno3 = (fila['Turno 3'] || fila['turno3'] || '').toString().trim();
      const nombreTurno4 = (fila['Turno 4'] || fila['turno4'] || '').toString().trim();

      if (!nombre || !correo_electronico) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({ fila: numeroFilaExcel, nombre: nombre || 'Sin nombre', correo: correo_electronico || 'Sin correo', motivo: 'Falta nombre o correo.' });
        continue;
      }

      let id_division: number | null = null;
      if (nombreDivision) {
        const div = await this.divisionRepository.findOne({ where: [{ nombre: nombreDivision }, { abreviatura: nombreDivision }] });
        if (div) id_division = div.id;
      }

      const idsTurnosEncontrados: number[] = [];
      for (const nombreTurno of [nombreTurno1, nombreTurno2, nombreTurno3, nombreTurno4]) {
        if (nombreTurno) {
          const tur = await this.turnoRepository.findOne({ where: { nombre: nombreTurno } });
          if (tur && !idsTurnosEncontrados.includes(tur.id)) {
            idsTurnosEncontrados.push(tur.id);
          }
        }
      }

      if (esCoordinador(ctx)) {
        const tieneSuTurno = idsTurnosEncontrados.includes(ctx.id_turno!);
        if (id_division !== ctx.id_division || !tieneSuTurno) {
          omitidosPorPermiso++;
          detallesErrores.push({ fila: numeroFilaExcel, nombre, correo: correo_electronico, motivo: 'Fuera de tu división o turno.' });
          continue;
        }
      }

      const existe = await this.usuarioRepository.findOne({ where: { correo_electronico } });
      if (existe) {
        omitidosPorCorreoDuplicado++;
        detallesErrores.push({ fila: numeroFilaExcel, nombre, correo: correo_electronico, motivo: 'El correo ya está registrado.' });
        continue;
      }

      try {
        await this.create(
          {
            nombre,
            apellido_paterno: fila['Apellido Paterno'] || fila['apellido_paterno'] || '',
            apellido_materno: fila['Apellido Materno'] || fila['apellido_materno'] || '',
            correo_electronico,
            telefono: fila['Telefono'] || fila['telefono'],
            titulo: fila['Titulo'] || fila['titulo'],
            es_psicologo: ['si', 'sí', 'true', '1', 'yes'].includes(String(fila['Es Psicologo'] ?? fila['es_psicologo'] ?? '').trim().toLowerCase()),
            id_division: id_division ?? undefined,
            id_turnos: idsTurnosEncontrados,
            color_calendario: /^#([0-9A-Fa-f]{6})$/.test((fila['Color'] || '').trim()) ? (fila['Color'] || '').trim().toUpperCase() : '#3ABEF9',
          },
          ctx,
        );
        totalInsertados++;
      } catch (error: any) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({ fila: numeroFilaExcel, nombre, correo: correo_electronico, motivo: error?.message || 'Error al guardar.' });
      }
    }

    return {
      totalFilasLeidas: filas.length,
      totalInsertados,
      omitidosPorCorreoDuplicado,
      omitidosPorPermiso,
      omitidosPorDatosInvalidos,
      contrasena_temporal_default: PASSWORD_DEFAULT_PROFESOR,
      detallesErrores,
    };
  }

  async generarPlantillaExcel(ctx: AdminContext): Promise<Buffer> {
    let divisiones = await this.divisionRepository.find({ order: { nombre: 'ASC' } });
    let turnos = await this.turnoRepository.find({ order: { nombre: 'ASC' } });

    if (esCoordinador(ctx)) {
      divisiones = divisiones.filter((d) => d.id === ctx.id_division);
      turnos = turnos.filter((t) => t.id === ctx.id_turno);
    }

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Profesores');

    const wsDiv = wb.addWorksheet('Divisiones');
    wsDiv.getCell('A1').value = 'Divisiones';
    divisiones.forEach((d, i) => (wsDiv.getCell(`A${i + 2}`).value = d.nombre));
    wsDiv.state = 'hidden';

    const wsTur = wb.addWorksheet('Turnos');
    wsTur.getCell('A1').value = 'Turnos';
    turnos.forEach((t, i) => (wsTur.getCell(`A${i + 2}`).value = t.nombre));
    wsTur.state = 'hidden';

    const paleta = [
      '#FEE2E2', '#FCA5A5', '#EF4444', '#B91C1C', '#7F1D1D', '#FFEDD5', '#FDBA74', '#F97316', '#C2410C', '#7C2D12',
      '#FEF3C7', '#FCD34D', '#F59E0B', '#B45309', '#78350F', '#FEF9C3', '#FDE047', '#EAB308', '#A16207', '#D9F99D',
      '#84CC16', '#3F6212', '#DCFCE7', '#86EFAC', '#22C55E', '#15803D', '#14532D', '#D1FAE5', '#6EE7B7', '#10B981',
      '#047857', '#CCFBF1', '#5EEAD4', '#14B8A6', '#0F766E', '#CFFAFE', '#67E8F9', '#06B6D4', '#0E7490', '#E0F2FE',
      '#7DD3FC', '#3ABEF9', '#0284C7', '#1E3A8A', '#E0E7FF', '#A5B4FC', '#6366F1', '#4338CA', '#F3E8FF', '#D8B4FE',
      '#A855F7', '#7E22CE', '#EDE9FE', '#A78BFA', '#8B5CF6', '#6D28D9', '#FCE7F3', '#F9A8D4', '#EC4899', '#BE185D',
      '#FDF2F8', '#F472B6', '#DB2777', '#F8FAFC', '#CBD5E1', '#64748B', '#334155', '#0F172A', '#FEF2F2', '#E7E5E4',
      '#A8A29E', '#78716C', '#44403C'
    ];
    const wsColor = wb.addWorksheet('Colores');
    wsColor.columns = [{ header: 'Color', key: 'swatch', width: 8 }, { header: 'Código HEX', key: 'hex', width: 14 }];
    paleta.forEach((c, i) => {
      const fila = i + 2;
      const swatch = wsColor.getCell(`A${fila}`);
      swatch.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + c.replace('#', '') } };
      wsColor.getCell(`B${fila}`).value = c;
      wsColor.getCell(`B${fila}`).numFmt = '@';
    });

    ws.columns = [
      { header: 'Nombre', key: 'nombre', width: 22 },
      { header: 'Apellido Paterno', key: 'ap', width: 22 },
      { header: 'Apellido Materno', key: 'am', width: 22 },
      { header: 'Correo', key: 'correo', width: 34 },
      { header: 'Telefono', key: 'tel', width: 16 },
      { header: 'Titulo', key: 'titulo', width: 18 },
      { header: 'Es Psicologo', key: 'psi', width: 16 },
      { header: 'Division', key: 'division', width: 48 },
      { header: 'Turno 1', key: 'turno1', width: 16 },
      { header: 'Turno 2', key: 'turno2', width: 16 },
      { header: 'Turno 3', key: 'turno3', width: 16 },
      { header: 'Turno 4', key: 'turno4', width: 16 },
      { header: 'Color', key: 'color', width: 16 },
    ];

    ws.getRow(1).eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3ABEF9' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
    ws.views = [{ state: 'frozen', ySplit: 1 }];

    const ultimaDiv = Math.max(divisiones.length + 1, 2);
    const ultimoTur = Math.max(turnos.length + 1, 2);
    const ultimoColor = paleta.length + 1;

    for (let fila = 2; fila <= 500; fila++) {
      ws.getCell(`G${fila}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Si,No"'] };
      ws.getCell(`H${fila}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`Divisiones!$A$2:$A$${ultimaDiv}`] };

      ws.getCell(`I${fila}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`Turnos!$A$2:$A$${ultimoTur}`] };
      ws.getCell(`J${fila}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`Turnos!$A$2:$A$${ultimoTur}`] };
      ws.getCell(`K${fila}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`Turnos!$A$2:$A$${ultimoTur}`] };
      ws.getCell(`L${fila}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`Turnos!$A$2:$A$${ultimoTur}`] };

      ws.getCell(`M${fila}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`Colores!$B$2:$B$${ultimoColor}`], showErrorMessage: false };
      ws.getCell(`M${fila}`).value = '#3ABEF9';
      ws.getCell(`M${fila}`).numFmt = '@';
    }

    if (esCoordinador(ctx) && divisiones[0] && turnos[0]) {
      ws.getCell('H2').value = divisiones[0].nombre;
      ws.getCell('I2').value = turnos[0].nombre;
    }

    const arrayBuffer = await wb.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer as ArrayBuffer);
  }

  async findAll(ctx: AdminContext): Promise<Profesor[]> {
    return this.profesorRepository.find({
      where: this.filtroAlcance(ctx),
      relations: ['usuario', 'division', 'turnos'],
    });
  }

  async findOne(id: number, ctx: AdminContext): Promise<Profesor> {
    const profesor = await this.profesorRepository.findOne({
      where: { id },
      relations: ['usuario', 'division', 'turnos', 'gruposTutorados', 'horarios'],
    });
    if (!profesor) throw new NotFoundException(`Profesor no encontrado.`);
    this.validarAcceso(profesor, ctx);
    return profesor;
  }

  async remove(id: number, ctx: AdminContext): Promise<void> {
    const profesor = await this.profesorRepository.findOne({ where: { id }, relations: ['usuario', 'turnos'] });
    if (!profesor) throw new NotFoundException(`Profesor no encontrado.`);
    this.validarAcceso(profesor, ctx);
    await this.profesorRepository.delete(id);
    await this.usuarioRepository.delete(profesor.id_usuario);
  }
}