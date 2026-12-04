import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import { AsignacionAcademica } from './entities/asignacion-academica.entity';
import { Profesor } from '../profesor/entities/profesor.entity';
import { Asignatura } from '../asignatura/entities/asignatura.entity';
import { Periodo } from '../periodo/entities/periodo.entity';
import { Grupo } from '../grupo/entities/grupo.entity';
import { Aula } from '../aula/entities/aula.entity';

interface CreateAsignacionAcademicaDto {
  id_profesor: number;
  id_asignatura: number;
  id_periodo: number;
  id_grupo?: number;
  id_grupos?: number[];
  id_aula?: number | null;
}

interface UpdateAsignacionAcademicaDto {
  id_profesor?: number;
  id_asignatura?: number;
  id_periodo?: number;
  id_grupo?: number;
  id_grupos?: number[];
  id_aula?: number | null;
}

@Injectable()
export class AsignacionAcademicaService {
  constructor(
    @InjectRepository(AsignacionAcademica)
    private readonly asignacionRepo: Repository<AsignacionAcademica>,
    @InjectRepository(Profesor)
    private readonly profesorRepo: Repository<Profesor>,
    @InjectRepository(Asignatura)
    private readonly asignaturaRepo: Repository<Asignatura>,
    @InjectRepository(Periodo)
    private readonly periodoRepo: Repository<Periodo>,
    @InjectRepository(Grupo)
    private readonly grupoRepo: Repository<Grupo>,
    @InjectRepository(Aula)
    private readonly aulaRepo: Repository<Aula>,
  ) {}

  private extraerIdDeCelda(valor: any): number | null {
    const texto = String(valor ?? '').trim();
    if (!texto) return null;
    const matchInicio = texto.match(/^(\d+)/);
    const num = matchInicio ? Number(matchInicio[1]) : Number(texto);
    return !Number.isNaN(num) && num > 0 ? num : null;
  }

  private formatearNombreProfesor(prof: any): string {
    const u = prof?.usuario;
    if (!u) {
      return prof?.abreviatura_nombre || `Profesor #${prof?.id || ''}`;
    }
    const partes = [
      prof?.titulo,
      u.nombre,
      u.apellido_paterno || u.apellidoPaterno,
      u.apellido_materno || u.apellidoMaterno,
    ].filter(Boolean);
    return partes.length > 0
      ? partes.join(' ')
      : prof?.abreviatura_nombre || `Profesor #${prof?.id || ''}`;
  }

  private async enriquecerAsignacion(item: AsignacionAcademica) {
    const raw = item as any;
    const idProf = raw.id_profesor ?? raw.profesor?.id ?? null;
    const idAsig = raw.id_asignatura ?? raw.asignatura?.id ?? null;
    const idPer = raw.id_periodo ?? raw.periodo?.id ?? null;
    const idGrupo = raw.id_grupo ?? raw.grupo?.id ?? null;
    const idAula = raw.id_aula ?? raw.aula?.id ?? null;

    const [profesor, asignatura, periodo, grupo, aula] = await Promise.all([
      raw.profesor ??
        (idProf
          ? this.profesorRepo.findOne({
              where: { id: idProf },
              relations: ['usuario'],
            })
          : null),
      raw.asignatura ??
        (idAsig
          ? this.asignaturaRepo.findOne({
              where: { id: idAsig },
              relations: ['divisiones'],
            })
          : null),
      raw.periodo ??
        (idPer
          ? this.periodoRepo.findOne({ where: { id: idPer } })
          : null),
      raw.grupo ??
        (idGrupo
          ? this.grupoRepo.findOne({
              where: { id: idGrupo },
              relations: ['turno'],
            })
          : null),
      raw.aula ??
        (idAula
          ? this.aulaRepo.findOne({
              where: { id: idAula },
              relations: ['edificio'],
            })
          : null),
    ]);

    return {
      ...raw,
      id_profesor: idProf,
      id_asignatura: idAsig,
      id_periodo: idPer,
      id_grupo: idGrupo,
      id_aula: idAula,
      profesor,
      asignatura,
      periodo,
      grupo,
      aula,
      nombre_profesor: profesor ? this.formatearNombreProfesor(profesor) : 'N/A',
      turno_nombre: grupo?.turno?.nombre || 'Sin turno',
      aula_nombre: aula?.nombre || 'Sin aula',
      edificio_nombre: aula?.edificio?.nombre || 'Sin edificio',
    };
  }

  async create(dto: CreateAsignacionAcademicaDto) {
    const dtoAny = dto as any;
    const idProfesor = Number(dtoAny.id_profesor);
    const idAsignatura = Number(dtoAny.id_asignatura);
    const idPeriodo = Number(dtoAny.id_periodo);
    const idAula =
      dtoAny.id_aula !== undefined &&
      dtoAny.id_aula !== null &&
      dtoAny.id_aula !== ''
        ? Number(dtoAny.id_aula)
        : null;

    const listaGrupos: number[] = Array.isArray(dtoAny.id_grupos)
      ? dtoAny.id_grupos.map((g: any) => Number(g)).filter((n: number) => n > 0)
      : dtoAny.id_grupo
        ? [Number(dtoAny.id_grupo)]
        : [];

    if (!idProfesor || !idAsignatura || !idPeriodo || listaGrupos.length === 0) {
      throw new BadRequestException(
        'Debes enviar profesor, asignatura, periodo y al menos un grupo.',
      );
    }

    const creados: any[] = [];
    for (const idGrupo of listaGrupos) {
      const nueva = this.asignacionRepo.create({
        id_profesor: idProfesor,
        id_asignatura: idAsignatura,
        id_periodo: idPeriodo,
        id_grupo: idGrupo,
        id_aula: idAula,
      } as any);

      const saved = await this.asignacionRepo.save(nueva);
      const entidad = (Array.isArray(saved) ? saved[0] : saved) as AsignacionAcademica;
      creados.push(await this.enriquecerAsignacion(entidad));
    }

    return creados.length === 1 ? creados[0] : creados;
  }

  async findAll() {
    const registros = await this.asignacionRepo.find({
      order: { id: 'DESC' },
    });
    return Promise.all(registros.map((r) => this.enriquecerAsignacion(r)));
  }

  async update(id: number, dto: UpdateAsignacionAcademicaDto) {
    const existente = await this.asignacionRepo.findOne({ where: { id } });
    if (!existente) {
      throw new NotFoundException(`Asignación con ID "${id}" no encontrada.`);
    }

    const dtoAny = dto as any;
    const actual = existente as any;

    if (dtoAny.id_profesor !== undefined) {
      actual.id_profesor = Number(dtoAny.id_profesor);
    }
    if (dtoAny.id_asignatura !== undefined) {
      actual.id_asignatura = Number(dtoAny.id_asignatura);
    }
    if (dtoAny.id_periodo !== undefined) {
      actual.id_periodo = Number(dtoAny.id_periodo);
    }
    if (dtoAny.id_grupo !== undefined) {
      actual.id_grupo = Number(dtoAny.id_grupo);
    } else if (Array.isArray(dtoAny.id_grupos) && dtoAny.id_grupos.length > 0) {
      actual.id_grupo = Number(dtoAny.id_grupos[0]);
    }
    if (dtoAny.id_aula !== undefined) {
      actual.id_aula =
        dtoAny.id_aula === null || dtoAny.id_aula === ''
          ? null
          : Number(dtoAny.id_aula);
    }

    const guardado = await this.asignacionRepo.save(actual);
    return this.enriquecerAsignacion(guardado as AsignacionAcademica);
  }

  async remove(id: number): Promise<void> {
    const result = await this.asignacionRepo.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Asignación con ID "${id}" no encontrada.`);
    }
  }

  async removeAll() {
    const total = await this.asignacionRepo.count();
    await this.asignacionRepo.createQueryBuilder().delete().execute();
    return { message: 'Todas las asignaciones fueron eliminadas.', eliminados: total };
  }

  // Generar plantilla Excel con listas desplegables ("ID - Nombre") en hoja oculta _Listas
  async generarPlantillaExcel(): Promise<Buffer> {
    const [profesores, asignaturas, periodos, grupos, aulas] = await Promise.all([
      this.profesorRepo.find({ relations: ['usuario'] }),
      this.asignaturaRepo.find(),
      this.periodoRepo.find(),
      this.grupoRepo.find({ relations: ['turno'] }),
      this.aulaRepo.find({ relations: ['edificio'] }),
    ]);

    const opcionesProfesor = profesores.map(
      (p: any) => `${p.id} - ${this.formatearNombreProfesor(p)}`,
    );

    const opcionesAsignatura = asignaturas.map(
      (a: any) => `${a.id} - ${a.nombre ?? `Asignatura ${a.id}`}`,
    );

    const opcionesPeriodo = periodos.map(
      (p: any) => `${p.id} - ${p.nombre ?? `Periodo ${p.id}`}`,
    );

    const opcionesGrupo = grupos.map((g: any) => {
      const extra = [g.grado ? `${g.grado}°` : '', g.turno?.nombre || '']
        .filter(Boolean)
        .join(' · ');
      return `${g.id} - ${g.nombre}${extra ? ` (${extra})` : ''}`;
    });

    const opcionesAula = aulas.map((a: any) => {
      const edif = a.edificio?.nombre ? ` (${a.edificio.nombre})` : '';
      return `${a.id} - ${a.nombre}${edif}`;
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Asignaciones');

    sheet.columns = [
      { header: 'id_profesor', key: 'id_profesor', width: 34 },
      { header: 'id_asignatura', key: 'id_asignatura', width: 34 },
      { header: 'id_periodo', key: 'id_periodo', width: 26 },
      { header: 'id_grupo', key: 'id_grupo', width: 28 },
      { header: 'id_aula', key: 'id_aula', width: 28 },
    ];

    sheet.getRow(1).font = { bold: true };

    sheet.addRow({
      id_profesor: opcionesProfesor[0] ?? '',
      id_asignatura: opcionesAsignatura[0] ?? '',
      id_periodo: opcionesPeriodo[0] ?? '',
      id_grupo: opcionesGrupo[0] ?? '',
      id_aula: opcionesAula[0] ?? '',
    });

    const listasSheet = workbook.addWorksheet('_Listas');
    listasSheet.state = 'hidden';

    const configuracionListas = [
      { colLetra: 'A', opciones: opcionesProfesor, titulo: 'Selección de profesor' },
      { colLetra: 'B', opciones: opcionesAsignatura, titulo: 'Selección de asignatura' },
      { colLetra: 'C', opciones: opcionesPeriodo, titulo: 'Selección de periodo' },
      { colLetra: 'D', opciones: opcionesGrupo, titulo: 'Selección de grupo' },
      { colLetra: 'E', opciones: opcionesAula, titulo: 'Selección de aula' },
    ];

    configuracionListas.forEach(({ colLetra, opciones, titulo }) => {
      if (opciones.length === 0) return;

      opciones.forEach((opcion, idx) => {
        listasSheet.getCell(`${colLetra}${idx + 1}`).value = opcion;
      });

      const formulaRango = `=_Listas!$${colLetra}$1:$${colLetra}$${opciones.length}`;

      for (let fila = 2; fila <= 500; fila++) {
        sheet.getCell(`${colLetra}${fila}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: [formulaRango],
          showErrorMessage: true,
          errorStyle: 'information',
          errorTitle: titulo,
          error:
            'Selecciona una opción del menú desplegable o escribe un ID válido.',
        };
      }
    });

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  // Importar asignaciones desde archivo Excel / CSV
  async importarDesdeExcel(buffer: Buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const nombreHoja = workbook.SheetNames.includes('Asignaciones')
      ? 'Asignaciones'
      : workbook.SheetNames[0];
    const hoja = workbook.Sheets[nombreHoja];
    const filasRaw = XLSX.utils.sheet_to_json<Record<string, any>>(hoja, {
      defval: '',
    });

    const filas = filasRaw.filter((f) =>
      [f.id_profesor, f.id_asignatura, f.id_periodo, f.id_grupo, f.id_aula].some(
        (val) => String(val ?? '').trim() !== '',
      ),
    );

    const [
      profesoresBD,
      asignaturasBD,
      periodosBD,
      gruposBD,
      aulasBD,
      existentes,
    ] = await Promise.all([
      this.profesorRepo.find(),
      this.asignaturaRepo.find(),
      this.periodoRepo.find(),
      this.grupoRepo.find(),
      this.aulaRepo.find(),
      this.asignacionRepo.find(),
    ]);

    const idsProfesores = new Set(profesoresBD.map((p: any) => Number(p.id)));
    const idsAsignaturas = new Set(asignaturasBD.map((a: any) => Number(a.id)));
    const idsPeriodos = new Set(periodosBD.map((p: any) => Number(p.id)));
    const idsGrupos = new Set(gruposBD.map((g: any) => Number(g.id)));
    const idsAulas = new Set(aulasBD.map((a: any) => Number(a.id)));

    const combinacionesExistentes = new Set(
      existentes.map(
        (e: any) =>
          `${e.id_profesor}-${e.id_asignatura}-${e.id_periodo}-${e.id_grupo}`,
      ),
    );

    const detallesErrores: Array<{
      fila: number;
      profesor: string;
      asignatura: string;
      grupo: string;
      motivo: string;
    }> = [];

    let totalInsertados = 0;
    let omitidosPorDuplicado = 0;
    let omitidosPorDatosInvalidos = 0;

    for (let i = 0; i < filas.length; i++) {
      const filaActual = filas[i];
      const numeroFila = i + 2;

      const rawProf = String(filaActual.id_profesor ?? '').trim();
      const rawAsig = String(filaActual.id_asignatura ?? '').trim();
      const rawPer = String(filaActual.id_periodo ?? '').trim();
      const rawGrupo = String(filaActual.id_grupo ?? '').trim();
      const rawAula = String(filaActual.id_aula ?? '').trim();

      const idProfesor = this.extraerIdDeCelda(rawProf);
      const idAsignatura = this.extraerIdDeCelda(rawAsig);
      const idPeriodo = this.extraerIdDeCelda(rawPer);
      const idGrupo = this.extraerIdDeCelda(rawGrupo);
      const idAula = rawAula ? this.extraerIdDeCelda(rawAula) : null;

      if (!idProfesor || !idAsignatura || !idPeriodo || !idGrupo) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          profesor: rawProf || 'Vacío',
          asignatura: rawAsig || 'Vacío',
          grupo: rawGrupo || 'Vacío',
          motivo:
            'Faltan campos obligatorios (id_profesor, id_asignatura, id_periodo o id_grupo).',
        });
        continue;
      }

      if (!idsProfesores.has(idProfesor)) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          profesor: rawProf,
          asignatura: rawAsig,
          grupo: rawGrupo,
          motivo: `ID de profesor inexistente: ${idProfesor}.`,
        });
        continue;
      }

      if (!idsAsignaturas.has(idAsignatura)) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          profesor: rawProf,
          asignatura: rawAsig,
          grupo: rawGrupo,
          motivo: `ID de asignatura inexistente: ${idAsignatura}.`,
        });
        continue;
      }

      if (!idsPeriodos.has(idPeriodo)) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          profesor: rawProf,
          asignatura: rawAsig,
          grupo: rawGrupo,
          motivo: `ID de periodo inexistente: ${idPeriodo}.`,
        });
        continue;
      }

      if (!idsGrupos.has(idGrupo)) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          profesor: rawProf,
          asignatura: rawAsig,
          grupo: rawGrupo,
          motivo: `ID de grupo inexistente: ${idGrupo}.`,
        });
        continue;
      }

      if (rawAula && (!idAula || !idsAulas.has(idAula))) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          profesor: rawProf,
          asignatura: rawAsig,
          grupo: rawGrupo,
          motivo: `ID de aula inexistente: ${rawAula}.`,
        });
        continue;
      }

      const llave = `${idProfesor}-${idAsignatura}-${idPeriodo}-${idGrupo}`;
      if (combinacionesExistentes.has(llave)) {
        omitidosPorDuplicado++;
        detallesErrores.push({
          fila: numeroFila,
          profesor: rawProf,
          asignatura: rawAsig,
          grupo: rawGrupo,
          motivo:
            'Asignación duplicada para el mismo profesor, materia, periodo y grupo.',
        });
        continue;
      }

      try {
        await this.create({
          id_profesor: idProfesor,
          id_asignatura: idAsignatura,
          id_periodo: idPeriodo,
          id_grupos: [idGrupo],
          ...(idAula ? { id_aula: idAula } : {}),
        } as CreateAsignacionAcademicaDto);
        combinacionesExistentes.add(llave);
        totalInsertados++;
      } catch (error: any) {
        const msg = String(error?.message || error?.response?.message || '');
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          profesor: rawProf,
          asignatura: rawAsig,
          grupo: rawGrupo,
          motivo: msg || 'Error al registrar la asignación.',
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