// src/asignatura/asignatura.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import * as ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import { Asignatura } from './entities/asignatura.entity';
import { Division } from '../division/entities/division.entity';
import { CreateAsignaturaDto } from './dto/create-asignatura.dto';
import { UpdateAsignaturaDto } from './dto/update-asignatura.dto';

@Injectable()
export class AsignaturaService {
  constructor(
    @InjectRepository(Asignatura)
    private readonly asignaturaRepository: Repository<Asignatura>,
    @InjectRepository(Division)
    private readonly divisionRepository: Repository<Division>,
  ) {}

  async create(createAsignaturaDto: CreateAsignaturaDto): Promise<Asignatura> {
    const dtoAny = createAsignaturaDto as any;

    const divisionIds = dtoAny.division_ids || [];

    const divisiones =
      divisionIds.length > 0
        ? await this.divisionRepository.find({ where: { id: In(divisionIds) } })
        : [];

    const {
      nombre,
      abreviatura,
      tipo,
      color_identificador,
      horas_semanales,
      duracion_bloque_horas_min,
      duracion_bloque_horas_max,
      division_ids,
      ...rest
    } = dtoAny;

    const asignatura = this.asignaturaRepository.create({
      ...rest,
      nombre,
      abreviatura,
      tipo,
      divisiones,
      colorIdentificador: color_identificador,
      horasSemanales:
        horas_semanales !== undefined ? Number(horas_semanales) : 0,
      duracionBloqueHorasMin:
        duracion_bloque_horas_min !== undefined
          ? Number(duracion_bloque_horas_min)
          : 0,
      duracionBloqueHorasMax:
        duracion_bloque_horas_max !== undefined
          ? Number(duracion_bloque_horas_max)
          : 0,
    });

    const saved = await this.asignaturaRepository.save(asignatura);
    return (Array.isArray(saved) ? saved[0] : saved) as unknown as Asignatura;
  }

  async findAll(): Promise<Asignatura[]> {
    return this.asignaturaRepository.find({
      relations: ['divisiones'],
    });
  }

  async findOne(id: number): Promise<Asignatura> {
    const asignatura = await this.asignaturaRepository.findOne({
      where: { id },
      relations: ['divisiones'],
    });

    if (!asignatura) {
      throw new NotFoundException(`Asignatura con ID "${id}" no encontrada.`);
    }
    return asignatura;
  }

  async update(
    id: number,
    updateAsignaturaDto: UpdateAsignaturaDto,
  ): Promise<Asignatura> {
    const updateAny = updateAsignaturaDto as any;

    const asignatura = await this.findOne(id);

    if (updateAny.division_ids !== undefined) {
      const divisionIds = updateAny.division_ids || [];
      asignatura.divisiones =
        divisionIds.length > 0
          ? await this.divisionRepository.find({ where: { id: In(divisionIds) } })
          : [];
    }

    const {
      nombre,
      abreviatura,
      tipo,
      color_identificador,
      horas_semanales,
      duracion_bloque_horas_min,
      duracion_bloque_horas_max,
      division_ids,
      ...rest
    } = updateAny;

    if (nombre !== undefined) asignatura.nombre = nombre;
    if (abreviatura !== undefined) asignatura.abreviatura = abreviatura;
    if (tipo !== undefined) asignatura.tipo = tipo;
    if (color_identificador !== undefined)
      asignatura.colorIdentificador = color_identificador;
    if (horas_semanales !== undefined)
      asignatura.horasSemanales = Number(horas_semanales);
    if (duracion_bloque_horas_min !== undefined)
      asignatura.duracionBloqueHorasMin = Number(duracion_bloque_horas_min);
    if (duracion_bloque_horas_max !== undefined)
      asignatura.duracionBloqueHorasMax = Number(duracion_bloque_horas_max);

    Object.assign(asignatura, rest);

    return this.asignaturaRepository.save(asignatura);
  }

  async remove(id: number): Promise<void> {
    const result = await this.asignaturaRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Asignatura con ID "${id}" no encontrada.`);
    }
  }

  // Generar plantilla Excel con lista desplegable en division_ids
  async generarPlantillaExcel(): Promise<Buffer> {
    const colorDefault = '#3ABEF9';
    const divisiones = await this.divisionRepository.find();

    const opcionesDivision = divisiones.map((d: any) => {
      const nombreDiv =
        d.nombre ??
        d.nombre_division ??
        d.descripcion ??
        d.clave ??
        `División ${d.id}`;
      return `${d.id} - ${nombreDiv}`;
    });

    const ejemploDivision =
      opcionesDivision.length > 0 ? opcionesDivision[0] : '';

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Asignaturas');

    sheet.columns = [
      { header: 'nombre', key: 'nombre', width: 28 },
      { header: 'abreviatura', key: 'abreviatura', width: 14 },
      { header: 'tipo', key: 'tipo', width: 16 },
      { header: 'division_ids', key: 'division_ids', width: 32 },
      { header: 'color_identificador', key: 'color_identificador', width: 20 },
      { header: 'horas_semanales', key: 'horas_semanales', width: 18 },
      {
        header: 'duracion_bloque_horas_min',
        key: 'duracion_bloque_horas_min',
        width: 26,
      },
      {
        header: 'duracion_bloque_horas_max',
        key: 'duracion_bloque_horas_max',
        width: 26,
      },
    ];

    // Estilo ligero en encabezados
    sheet.getRow(1).font = { bold: true };

    // Fila de ejemplo
    sheet.addRow({
      nombre: 'Programación Web',
      abreviatura: 'PW',
      tipo: 'Básica',
      division_ids: ejemploDivision,
      color_identificador: colorDefault,
      horas_semanales: 4,
      duracion_bloque_horas_min: 1,
      duracion_bloque_horas_max: 2,
    });

    // Hoja con las opciones para el menú desplegable
    if (opcionesDivision.length > 0) {
      const listasSheet = workbook.addWorksheet('_Listas');
      opcionesDivision.forEach((opcion, idx) => {
        listasSheet.getCell(`A${idx + 1}`).value = opcion;
      });
      // Si quieres que se vea o no la pestaña _Listas, cambia 'hidden' por 'visible'
      listasSheet.state = 'hidden';

      const ultimaFilaLista = opcionesDivision.length;
      const formulaRango = `=_Listas!$A$1:$A$${ultimaFilaLista}`;

      // Aplicar desplegable de la fila 2 a la 500 en columna D (division_ids)
      for (let fila = 2; fila <= 500; fila++) {
        sheet.getCell(`D${fila}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: [formulaRango],
          showErrorMessage: true,
          errorStyle: 'information',
          errorTitle: 'Selección de división',
          error:
            'Selecciona una división del menú desplegable o escribe un ID válido.',
        };
      }
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  // Importar asignaturas desde archivo Excel / CSV
  async importarDesdeExcel(buffer: Buffer) {
    const colorDefault = '#3ABEF9';
    const workbook = XLSX.read(buffer, { type: 'buffer' });

    const nombreHoja = workbook.SheetNames.includes('Asignaturas')
      ? 'Asignaturas'
      : workbook.SheetNames[0];
    const hoja = workbook.Sheets[nombreHoja];
    const filasRaw = XLSX.utils.sheet_to_json<Record<string, any>>(hoja, {
      defval: '',
    });

    const filas = filasRaw.filter((f) =>
      [
        f.nombre,
        f.Nombre,
        f.abreviatura,
        f.Abreviatura,
        f.tipo,
        f.Tipo,
        f.division_ids,
        f.divisiones,
        f.id_division,
        f.color_identificador,
        f.colorIdentificador,
        f.color,
        f.horas_semanales,
        f.duracion_bloque_horas_min,
        f.duracion_bloque_horas_max,
      ].some((val) => String(val ?? '').trim() !== ''),
    );

    const existentes = await this.asignaturaRepository.find();
    const nombresExistentes = new Set(
      existentes.map((a) => String(a.nombre || '').trim().toLowerCase()),
    );

    const divisionesBD = await this.divisionRepository.find();
    const idsDivisionesValidas = new Set(
      divisionesBD.map((d: any) => Number(d.id)),
    );

    const detallesErrores: Array<{
      fila: number;
      nombre: string;
      abreviatura: string;
      tipo: string;
      motivo: string;
    }> = [];

    let totalInsertados = 0;
    let omitidosPorDuplicado = 0;
    let omitidosPorDatosInvalidos = 0;

    const hexRegex = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;

    for (let i = 0; i < filas.length; i++) {
      const filaActual = filas[i];
      const numeroFila = i + 2;

      const nombre = String(
        filaActual.nombre ?? filaActual.Nombre ?? '',
      ).trim();
      const abreviatura = String(
        filaActual.abreviatura ?? filaActual.Abreviatura ?? '',
      ).trim();
      const tipo = String(filaActual.tipo ?? filaActual.Tipo ?? '').trim();

      // Soporta tanto "1 - Tecnologías..." como "1" o "1, 2"
      const rawDivisiones = String(
        filaActual.division_ids ??
          filaActual.divisiones ??
          filaActual.id_division ??
          '',
      ).trim();

      const idsSolicitados = rawDivisiones
        ? rawDivisiones
            .split(',')
            .map((parte) => {
              const matchInicio = parte.trim().match(/^(\d+)/);
              return matchInicio ? Number(matchInicio[1]) : Number(parte.trim());
            })
            .filter((n) => !Number.isNaN(n) && n > 0)
        : [];

      const idsNoEncontrados = idsSolicitados.filter(
        (idDiv) => !idsDivisionesValidas.has(idDiv),
      );
      if (idsNoEncontrados.length > 0) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre: nombre || 'Sin nombre',
          abreviatura,
          tipo,
          motivo: `ID(s) de división inexistente(s): ${idsNoEncontrados.join(', ')}.`,
        });
        continue;
      }

      const rawColor = String(
        filaActual.color_identificador ??
          filaActual.colorIdentificador ??
          filaActual.color ??
          '',
      ).trim();

      let color_identificador = colorDefault;
      if (rawColor) {
        const normalizado = rawColor.startsWith('#') ? rawColor : `#${rawColor}`;
        if (hexRegex.test(normalizado)) {
          color_identificador = normalizado;
        }
      }

      const horas_semanales =
        filaActual.horas_semanales !== '' &&
        !Number.isNaN(Number(filaActual.horas_semanales))
          ? Math.max(0, Number(filaActual.horas_semanales))
          : 0;

      const duracion_bloque_horas_min =
        filaActual.duracion_bloque_horas_min !== '' &&
        !Number.isNaN(Number(filaActual.duracion_bloque_horas_min))
          ? Math.max(0, Number(filaActual.duracion_bloque_horas_min))
          : 0;

      const duracion_bloque_horas_max =
        filaActual.duracion_bloque_horas_max !== '' &&
        !Number.isNaN(Number(filaActual.duracion_bloque_horas_max))
          ? Math.max(0, Number(filaActual.duracion_bloque_horas_max))
          : 0;

      if (!nombre) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre: 'Sin nombre',
          abreviatura,
          tipo,
          motivo: 'Falta el campo obligatorio nombre',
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
          tipo,
          motivo: 'Asignatura ya registrada con ese nombre',
        });
        continue;
      }

      try {
        await this.create({
          nombre,
          ...(abreviatura ? { abreviatura } : {}),
          ...(tipo ? { tipo } : {}),
          division_ids: idsSolicitados,
          color_identificador,
          horas_semanales,
          duracion_bloque_horas_min,
          duracion_bloque_horas_max,
        } as CreateAsignaturaDto);

        nombresExistentes.add(nombreKey);
        totalInsertados++;
      } catch (error: any) {
        const msg = String(error?.message || error?.response?.message || '');
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura,
          tipo,
          motivo: msg || 'Datos inválidos al crear asignatura',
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
}