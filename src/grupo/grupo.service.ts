// src/grupo/grupo.service.ts

import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as XLSX from 'xlsx';
import * as ExcelJS from 'exceljs';
import { Grupo } from './entities/grupo.entity';
import { CreateGrupoDto } from './dto/create-grupo.dto';
import { UpdateGrupoDto } from './dto/update-grupo.dto';
import { Division } from '../division/entities/division.entity';
import { Turno } from '../turno/entities/turno.entity';
import { Profesor } from '../profesor/entities/profesor.entity';

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

@Injectable()
export class GrupoService {
  constructor(
    @InjectRepository(Grupo)
    private readonly grupoRepository: Repository<Grupo>,
    @InjectRepository(Division)
    private readonly divisionRepository: Repository<Division>,
    @InjectRepository(Turno)
    private readonly turnoRepository: Repository<Turno>,
    @InjectRepository(Profesor)
    private readonly profesorRepository: Repository<Profesor>,
  ) {}

  private normalizarColor(color: unknown): string {
    const limpio = String(color ?? '').trim();
    if (!limpio) return '#3ABEF9';
    const conHash = limpio.startsWith('#') ? limpio : `#${limpio}`;
    return HEX_COLOR_REGEX.test(conHash) ? conHash.toUpperCase() : '#3ABEF9';
  }

  private extraerIdDesdeCelda(valor: unknown): number | null {
    if (valor === null || valor === undefined || valor === '') return null;
    if (typeof valor === 'number' && Number.isInteger(valor) && valor > 0) {
      return valor;
    }
    const texto = String(valor).trim();
    if (!texto) return null;
    const match = texto.match(/^(\d+)\s*(?:\s[-–—|:]\s|$)/);
    if (match) {
      const id = Number(match[1]);
      return Number.isInteger(id) && id > 0 ? id : null;
    }
    if (/^\d+$/.test(texto)) {
      const id = Number(texto);
      return Number.isInteger(id) && id > 0 ? id : null;
    }
    return null;
  }

  // CREATE (Mapeo explícito de snake_case a camelCase + validación de FKs)
  async create(createGrupoDto: CreateGrupoDto): Promise<Grupo> {
    const {
      nombre,
      abreviatura,
      grado,
      id_turno,
      id_division,
      tutor_id,
      color_identificador,
    } = createGrupoDto;

    const division = await this.divisionRepository.findOneBy({ id: id_division });
    if (!division) {
      throw new BadRequestException(`La división con ID "${id_division}" no existe.`);
    }

    const turno = await this.turnoRepository.findOneBy({ id: id_turno });
    if (!turno) {
      throw new BadRequestException(`El turno con ID "${id_turno}" no existe.`);
    }

    let tutorValidoId: number | undefined = undefined;
    if (tutor_id !== undefined && tutor_id !== null) {
      const profesor = await this.profesorRepository.findOneBy({ id: tutor_id });
      if (!profesor) {
        throw new BadRequestException(`El tutor (profesor) con ID "${tutor_id}" no existe.`);
      }
      tutorValidoId = profesor.id;
    }

    const nombreLimpio = nombre.trim();
    const abrevLimpia = (abreviatura || nombreLimpio).trim();
    const gradoLimpio = grado !== undefined && grado !== null ? String(grado).trim() : '1';
    const colorFinal = this.normalizarColor(color_identificador);

    const grupoData: Partial<Grupo> = {
      nombre: nombreLimpio,
      abreviatura: abrevLimpia,
      grado: gradoLimpio,
      id_turno,
      id_division,
      ...(tutorValidoId !== undefined ? { tutor_id: tutorValidoId } : {}),
      colorIdentificador: colorFinal,
    };

    const grupo = this.grupoRepository.create(grupoData);
    return this.grupoRepository.save(grupo);
  }

  // Generar plantilla Excel con listas desplegables reales y hoja de catálogos
  async generarPlantillaExcel(): Promise<Buffer> {
    const [divisiones, turnos, profesores] = await Promise.all([
      this.divisionRepository.find({ order: { id: 'ASC' } }),
      this.turnoRepository.find({ order: { id: 'ASC' } }),
      this.profesorRepository.find({
        relations: ['usuario'],
        order: { id: 'ASC' },
      }),
    ]);

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Grupos');
    const catalogSheet = workbook.addWorksheet('Catalogos');

    const headers = [
      'nombre',
      'abreviatura',
      'grado',
      'id_division',
      'id_turno',
      'tutor_id',
      'color_identificador',
    ];

    const headerRow = sheet.addRow(headers);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0284C7' },
    };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
    headerRow.height = 24;

    const primeraDivisionId = divisiones[0]?.id ?? 1;
    const primerTurnoId = turnos[0]?.id ?? 1;
    const primerTutorId = profesores[0]?.id ?? '';

    const exampleRow = sheet.addRow([
      'IDGS14',
      'IDGS14',
      '10',
      primeraDivisionId,
      primerTurnoId,
      primerTutorId,
      '#3ABEF9',
    ]);
    exampleRow.height = 20;

    sheet.columns = [
      { key: 'nombre', width: 24 },
      { key: 'abreviatura', width: 20 },
      { key: 'grado', width: 14 },
      { key: 'id_division', width: 22 },
      { key: 'id_turno', width: 20 },
      { key: 'tutor_id', width: 20 },
      { key: 'color_identificador', width: 22 },
    ];

    // Hoja Catalogos: Divisiones (A-B), Turnos (D-E), Profesores (G-H)
    const catHeader = catalogSheet.addRow([
      'ID División',
      'Nombre División',
      '',
      'ID Turno',
      'Nombre Turno',
      '',
      'ID Tutor',
      'Nombre Tutor',
    ]);
    catHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    catHeader.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF213448' },
    };

    catalogSheet.columns = [
      { width: 14 },
      { width: 34 },
      { width: 4 },
      { width: 14 },
      { width: 24 },
      { width: 4 },
      { width: 14 },
      { width: 32 },
    ];

    const maxFilasCatalogo = Math.max(
      divisiones.length,
      turnos.length,
      profesores.length,
      1,
    );

    const divisionOptions: string[] = [];
    const turnoOptions: string[] = [];
    const tutorOptions: string[] = [];

    for (let idx = 0; idx < maxFilasCatalogo; idx++) {
      const div = divisiones[idx];
      const turno = turnos[idx];
      const prof = profesores[idx];

      const divEtiqueta = div
        ? `${div.id} - ${div.nombre}${div.abreviatura ? ` (${div.abreviatura})` : ''}`
        : '';
      const turnoEtiqueta = turno
        ? `${turno.id} - ${turno.nombre || `Turno #${turno.id}`}`
        : '';

      const usuarioObj = prof?.usuario as Record<string, any> | undefined;
      const nombreUsuario = usuarioObj
        ? usuarioObj.nombre ||
          usuarioObj.nombreCompleto ||
          [usuarioObj.nombres, usuarioObj.apellidos].filter(Boolean).join(' ') ||
          usuarioObj.email ||
          ''
        : '';
      const nombreProf = prof
        ? [prof.titulo, nombreUsuario || prof.abreviatura_nombre]
            .filter(Boolean)
            .join(' ') || `Profesor #${prof.id}`
        : '';
      const tutorEtiqueta = prof ? `${prof.id} - ${nombreProf}` : '';

      if (divEtiqueta) divisionOptions.push(divEtiqueta);
      if (turnoEtiqueta) turnoOptions.push(turnoEtiqueta);
      if (tutorEtiqueta) tutorOptions.push(tutorEtiqueta);

      catalogSheet.addRow([
        div ? div.id : '',
        div ? `${div.nombre}${div.abreviatura ? ` (${div.abreviatura})` : ''}` : '',
        '',
        turno ? turno.id : '',
        turno ? turno.nombre || `Turno #${turno.id}` : '',
        '',
        prof ? prof.id : '',
        nombreProf,
      ]);
    }

    // Listas desplegables en filas 2 a 500
    const maxFilaValidacion = 500;
    const divFormula = `"${(divisionOptions.length ? divisionOptions : ['1 - División']).join(',').slice(0, 250)}"`;
    const turnoFormula = `"${(turnoOptions.length ? turnoOptions : ['1 - Turno']).join(',').slice(0, 250)}"`;
    const tutorFormula = `"${(tutorOptions.length ? tutorOptions : ['']).join(',').slice(0, 250)}"`;

    for (let fila = 2; fila <= maxFilaValidacion; fila++) {
      sheet.getCell(`D${fila}`).dataValidation = {
        type: 'list',
        allowBlank: false,
        formulae: [divFormula],
        showErrorMessage: false,
      };

      sheet.getCell(`E${fila}`).dataValidation = {
        type: 'list',
        allowBlank: false,
        formulae: [turnoFormula],
        showErrorMessage: false,
      };

      if (tutorOptions.length > 0) {
        sheet.getCell(`F${fila}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: [tutorFormula],
          showErrorMessage: false,
        };
      }
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  // Método para importar grupos de forma masiva desde un archivo Excel o CSV
  async importarDesdeExcel(buffer: Buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const filas: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, {
      defval: '',
    });

    const [existentes, divisiones, turnos, profesores] = await Promise.all([
      this.grupoRepository.find(),
      this.divisionRepository.find(),
      this.turnoRepository.find(),
      this.profesorRepository.find(),
    ]);

    const nombresExistentes = new Set(
      existentes.map((g) => String(g.nombre || '').trim().toLowerCase()),
    );
    const divisionIdsValidas = new Set(divisiones.map((d) => Number(d.id)));
    const turnoIdsValidos = new Set(turnos.map((t) => Number(t.id)));
    const tutorIdsValidos = new Set(profesores.map((p) => Number(p.id)));

    const detallesErrores: Array<{
      fila: number;
      nombre: string;
      abreviatura: string;
      motivo: string;
    }> = [];

    let totalInsertados = 0;
    let omitidosPorDuplicado = 0;
    let omitidosPorDatosInvalidos = 0;

    for (let i = 0; i < filas.length; i++) {
      const fila = filas[i];
      const numeroFila = i + 2;

      const nombre = String(fila['nombre'] ?? fila['Nombre'] ?? '').trim();
      const abreviatura = String(
        fila['abreviatura'] ?? fila['Abreviatura'] ?? nombre,
      ).trim();
      const gradoRaw = fila['grado'] ?? fila['Grado'] ?? '1';
      const grado = String(gradoRaw).trim() || '1';

      const id_division = this.extraerIdDesdeCelda(
        fila['id_division'] ?? fila['Id Division'] ?? fila['Division ID'] ?? fila['idDivision'],
      );
      const id_turno = this.extraerIdDesdeCelda(
        fila['id_turno'] ?? fila['Id Turno'] ?? fila['Turno ID'] ?? fila['idTurno'],
      );

      const tutorRaw =
        fila['tutor_id'] ?? fila['Tutor ID'] ?? fila['Id Tutor'] ?? fila['tutorId'];
      const tutor_id = this.extraerIdDesdeCelda(tutorRaw);

      const color_identificador = this.normalizarColor(
        fila['color_identificador'] ?? fila['Color'] ?? fila['color'] ?? '#3ABEF9',
      );

      if (!nombre || !id_division || !id_turno) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre: nombre || 'Sin nombre',
          abreviatura: abreviatura || '—',
          motivo: 'Faltan campos obligatorios (nombre, id_division o id_turno)',
        });
        continue;
      }

      if (!divisionIdsValidas.has(id_division)) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura,
          motivo: `id_division "${id_division}" no existe en el catálogo de divisiones`,
        });
        continue;
      }

      if (!turnoIdsValidos.has(id_turno)) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura,
          motivo: `id_turno "${id_turno}" no existe en el catálogo de turnos`,
        });
        continue;
      }

      if (tutor_id !== null && !tutorIdsValidos.has(tutor_id)) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura,
          motivo: `tutor_id "${tutor_id}" no existe en el catálogo de profesores`,
        });
        continue;
      }

      const nombreKey = nombre.toLowerCase();
      if (nombresExistentes.has(nombreKey)) {
        omitidosPorDuplicado++;
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura,
          motivo: `El grupo "${nombre}" ya existe`,
        });
        continue;
      }

      try {
        await this.create({
          nombre,
          abreviatura,
          grado,
          id_division,
          id_turno,
          tutor_id: tutor_id ?? undefined,
          color_identificador,
        } as CreateGrupoDto);

        nombresExistentes.add(nombreKey);
        totalInsertados++;
      } catch (error: any) {
        omitidosPorDatosInvalidos++;
        const msg =
          error?.response?.message || error?.message || 'Error al insertar el grupo';
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura,
          motivo: Array.isArray(msg) ? msg.join(', ') : String(msg),
        });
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

  // READ ALL
  async findAll(): Promise<Grupo[]> {
    return this.grupoRepository.find({
      relations: ['division', 'turno', 'tutor', 'tutor.usuario'],
    });
  }

  // READ ONE
  async findOne(id: number): Promise<Grupo> {
    const grupo = await this.grupoRepository.findOne({
      where: { id },
      relations: ['turno', 'division', 'tutor', 'tutor.usuario'],
    });

    if (!grupo) {
      throw new NotFoundException(`Grupo con ID "${id}" no encontrado.`);
    }
    return grupo;
  }

  // UPDATE
  async update(id: number, updateGrupoDto: UpdateGrupoDto): Promise<Grupo> {
    const {
      nombre,
      abreviatura,
      grado,
      id_turno,
      id_division,
      tutor_id,
      color_identificador,
      ...rest
    } = updateGrupoDto;

    const updateObject = {
      ...rest,
      ...(nombre !== undefined && { nombre }),
      ...(abreviatura !== undefined && { abreviatura }),
      ...(grado !== undefined && { grado }),
      ...(id_turno !== undefined && { id_turno }),
      ...(id_division !== undefined && { id_division }),
      ...(tutor_id !== undefined && { tutor_id }),
      ...(color_identificador !== undefined && { colorIdentificador: color_identificador }),
    };

    const result = await this.grupoRepository.update(id, updateObject);

    if (result.affected === 0) {
      throw new NotFoundException(`Grupo con ID "${id}" no encontrado.`);
    }

    const updatedGrupo = await this.grupoRepository.findOne({
      where: { id },
      relations: ['turno', 'division', 'tutor', 'tutor.usuario'],
    });

    if (!updatedGrupo) {
      throw new NotFoundException(`Grupo con ID "${id}" no encontrado después de actualizar.`);
    }
    return updatedGrupo;
  }

  // DELETE
  async remove(id: number): Promise<void> {
    const result = await this.grupoRepository.delete(id);

    if (result.affected === 0) {
      throw new NotFoundException(`Grupo con ID "${id}" no encontrado.`);
    }
  }
}