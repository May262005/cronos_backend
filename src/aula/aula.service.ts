// src/aula/aula.service.ts

import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as XLSX from 'xlsx';
import * as ExcelJS from 'exceljs';
import { Aula } from './entities/aula.entity';
import { Edificio } from '../edificio/entities/edificio.entity';
import { CreateAulaDto } from './dto/create-aula.dto';
import { UpdateAulaDto } from './dto/update-aula.dto';

@Injectable()
export class AulaService {
  constructor(
    @InjectRepository(Aula)
    private readonly aulaRepository: Repository<Aula>,
    @InjectRepository(Edificio)
    private readonly edificioRepository: Repository<Edificio>,
  ) {}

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

  // --- C: CREATE (Crear una nueva Aula) ---
  async create(createAulaDto: CreateAulaDto): Promise<Aula> {
    const { id_edificio, ...rest } = createAulaDto as any;
    const edificioIdNum = Number(id_edificio);

    if (!edificioIdNum || Number.isNaN(edificioIdNum)) {
      throw new BadRequestException('El ID del edificio es obligatorio y debe ser un número entero.');
    }

    const edificio = await this.edificioRepository.findOneBy({ id: edificioIdNum });
    if (!edificio) {
      throw new BadRequestException(`El edificio con ID "${edificioIdNum}" no existe.`);
    }

    const aula = this.aulaRepository.create({
      ...rest,
      nombre: String(rest.nombre ?? '').trim(),
      abreviatura: rest.abreviatura ? String(rest.abreviatura).trim() : '',
      ubicacion: rest.ubicacion ? String(rest.ubicacion).trim() : '',
      capacidad: Number(rest.capacidad),
      id_edificio: edificioIdNum,
      edificio: { id: edificioIdNum } as any,
    });

    return (await this.aulaRepository.save(aula)) as unknown as Aula;
  }

  // --- R: READ (Buscar todas las Aulas) ---
  async findAll(): Promise<Aula[]> {
    return this.aulaRepository.find({
      relations: ['edificio'],
    });
  }

  // --- R: READ (Buscar una Aula por ID) ---
  async findOne(id: number): Promise<Aula> {
    const aula = await this.aulaRepository.findOne({
      where: { id },
      relations: ['edificio'],
    });

    if (!aula) {
      throw new NotFoundException(`Aula con ID "${id}" no encontrada.`);
    }
    return aula;
  }

  // --- U: UPDATE (Actualizar una Aula) ---
  async update(id: number, updateAulaDto: UpdateAulaDto): Promise<Aula> {
    const aula = await this.findOne(id);
    const { id_edificio, ...rest } = updateAulaDto as any;

    this.aulaRepository.merge(aula, rest);

    if (id_edificio !== undefined) {
      const edificioIdNum = Number(id_edificio);
      if (edificioIdNum) {
        const edificio = await this.edificioRepository.findOneBy({ id: edificioIdNum });
        if (!edificio) {
          throw new BadRequestException(`El edificio con ID "${edificioIdNum}" no existe.`);
        }
        aula.id_edificio = edificioIdNum;
        aula.edificio = { id: edificioIdNum } as any;
      } else {
        aula.edificio = null as any;
      }
    }

    return await this.aulaRepository.save(aula);
  }

  // --- D: DELETE (Eliminar una Aula) ---
  async remove(id: number): Promise<void> {
    const result = await this.aulaRepository.delete(id);

    if (result.affected === 0) {
      throw new NotFoundException(`Aula con ID "${id}" no encontrada.`);
    }
  }

  // Generar plantilla Excel con lista desplegable de edificios existentes
  async generarPlantillaExcel(): Promise<Buffer> {
    const edificios = await this.edificioRepository.find({
      relations: ['division'],
      order: { id: 'ASC' },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Aulas');
    const refSheet = workbook.addWorksheet('Edificios');

    const headers = [
      'nombre',
      'abreviatura',
      'ubicacion',
      'capacidad',
      'id_edificio',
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

    const primerEdificioId = edificios[0]?.id ?? 1;

    const exampleRow = sheet.addRow([
      'Laboratorio de Cómputo 1',
      'LC1',
      'Planta baja, ala norte',
      35,
      primerEdificioId,
    ]);
    exampleRow.height = 20;

    sheet.columns = [
      { key: 'nombre', width: 28 },
      { key: 'abreviatura', width: 18 },
      { key: 'ubicacion', width: 26 },
      { key: 'capacidad', width: 14 },
      { key: 'id_edificio', width: 22 },
    ];

    // Pestaña de referencia de edificios
    const refHeader = refSheet.addRow([
      'ID Edificio',
      'Nombre Edificio',
      'Abreviatura',
      'Tipo',
      'División',
    ]);
    refHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    refHeader.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF213448' },
    };

    refSheet.columns = [
      { width: 14 },
      { width: 32 },
      { width: 16 },
      { width: 18 },
      { width: 28 },
    ];

    const edificioOptions: string[] = [];

    for (const edif of edificios) {
      const etiqueta = `${edif.id} - ${edif.nombre}${edif.abreviatura ? ` (${edif.abreviatura})` : ''}`;
      edificioOptions.push(etiqueta);

      refSheet.addRow([
        edif.id,
        edif.nombre,
        edif.abreviatura || '—',
        edif.tipo || '—',
        edif.division?.nombre || '—',
      ]);
    }

    const formulaEdificios = `"${(edificioOptions.length ? edificioOptions : ['1 - Edificio']).join(',').slice(0, 250)}"`;

    for (let fila = 2; fila <= 500; fila++) {
      sheet.getCell(`E${fila}`).dataValidation = {
        type: 'list',
        allowBlank: false,
        formulae: [formulaEdificios],
        showErrorMessage: false,
      };
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  // Importar aulas masivamente desde Excel / CSV
  async importarDesdeExcel(buffer: Buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const primeraHoja = workbook.SheetNames[0];
    const hoja = workbook.Sheets[primeraHoja];
    const filas = XLSX.utils.sheet_to_json<Record<string, any>>(hoja, {
      defval: '',
    });

    const [existentes, edificios] = await Promise.all([
      this.aulaRepository.find({ relations: ['edificio'] }),
      this.edificioRepository.find(),
    ]);

    const edificioIdsValidos = new Set(edificios.map((e) => Number(e.id)));
    const clavesExistentes = new Set(
      existentes.map(
        (a) =>
          `${String(a.nombre || '').trim().toLowerCase()}__${Number(a.id_edificio ?? a.edificio?.id ?? 0)}`,
      ),
    );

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
        fila['abreviatura'] ?? fila['Abreviatura'] ?? '',
      ).trim();
      const ubicacion = String(
        fila['ubicacion'] ?? fila['Ubicacion'] ?? fila['Ubicación'] ?? '',
      ).trim();
      const capacidadRaw = fila['capacidad'] ?? fila['Capacidad'];
      const capacidad = Number(capacidadRaw);
      const id_edificio = this.extraerIdDesdeCelda(
        fila['id_edificio'] ?? fila['Id Edificio'] ?? fila['Edificio ID'] ?? fila['idEdificio'],
      );

      if (!nombre || !id_edificio || Number.isNaN(capacidad) || capacidad < 1) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre: nombre || 'Sin nombre',
          abreviatura: abreviatura || '—',
          motivo: 'Faltan campos obligatorios o capacidad inválida (nombre, capacidad >= 1 e id_edificio)',
        });
        continue;
      }

      if (!edificioIdsValidos.has(id_edificio)) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura: abreviatura || '—',
          motivo: `id_edificio "${id_edificio}" no existe en el catálogo de edificios`,
        });
        continue;
      }

      const clave = `${nombre.toLowerCase()}__${id_edificio}`;
      if (clavesExistentes.has(clave)) {
        omitidosPorDuplicado++;
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura: abreviatura || '—',
          motivo: `El aula "${nombre}" ya existe en ese edificio`,
        });
        continue;
      }

      try {
        await this.create({
          nombre,
          abreviatura,
          ubicacion,
          capacidad: Math.trunc(capacidad),
          id_edificio,
        } as CreateAulaDto);

        clavesExistentes.add(clave);
        totalInsertados++;
      } catch (error: any) {
        omitidosPorDatosInvalidos++;
        const msg =
          error?.response?.message || error?.message || 'Error al insertar el aula';
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura: abreviatura || '—',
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
}