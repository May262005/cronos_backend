// src/division/division.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as XLSX from 'xlsx';
import { Division } from './entities/division.entity';
import { CreateDivisionDto } from './dto/create-division.dto';
import { UpdateDivisionDto } from './dto/update-division.dto';

@Injectable()
export class DivisionService {
  constructor(
    @InjectRepository(Division)
    private readonly divisionRepository: Repository<Division>,
  ) {}

  // CREATE
  async create(createDivisionDto: CreateDivisionDto): Promise<Division> {
    const division = this.divisionRepository.create({
      nombre: createDivisionDto.nombre.trim(),
      abreviatura: createDivisionDto.abreviatura.trim(),
    });
    return this.divisionRepository.save(division);
  }

  // READ ALL
  async findAll(): Promise<Division[]> {
    return this.divisionRepository.find();
  }

  // READ ONE
  async findOne(id: number): Promise<Division> {
    const division = await this.divisionRepository.findOneBy({ id });

    if (!division) {
      throw new NotFoundException(`División con ID "${id}" no encontrada.`);
    }
    return division;
  }

  // UPDATE
  async update(
    id: number,
    updateDivisionDto: UpdateDivisionDto,
  ): Promise<Division> {
    const division = await this.divisionRepository.findOneBy({ id });

    if (!division) {
      throw new NotFoundException(`División con ID "${id}" no encontrada.`);
    }

    this.divisionRepository.merge(division, updateDivisionDto);
    return this.divisionRepository.save(division);
  }

  // DELETE
  async remove(id: number): Promise<void> {
    const result = await this.divisionRepository.delete(id);

    if (result.affected === 0) {
      throw new NotFoundException(`División con ID "${id}" no encontrada.`);
    }
  }

  // Generar plantilla Excel para divisiones
  async generarPlantillaExcel(): Promise<Buffer> {
    const filasEjemplo = [
      {
        nombre: 'Ingeniería Civil',
        abreviatura: 'IC',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(filasEjemplo);
    worksheet['!cols'] = [{ wch: 36 }, { wch: 18 }];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Divisiones');

    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  // Importar divisiones desde archivo Excel / CSV
  async importarDesdeExcel(buffer: Buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const primeraHoja = workbook.SheetNames[0];
    const hoja = workbook.Sheets[primeraHoja];
    const filas = XLSX.utils.sheet_to_json<Record<string, any>>(hoja, {
      defval: '',
    });

    const existentes = await this.divisionRepository.find();
    const nombresExistentes = new Set(
      existentes.map((d) => String(d.nombre || '').trim().toLowerCase()),
    );
    const abreviaturasExistentes = new Set(
      existentes.map((d) => String(d.abreviatura || '').trim().toLowerCase()),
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
      const filaActual = filas[i];
      const numeroFila = i + 2;

      const nombre = String(
        filaActual.nombre ?? filaActual.Nombre ?? '',
      ).trim();
      const abreviatura = String(
        filaActual.abreviatura ?? filaActual.Abreviatura ?? '',
      ).trim();

      if (!nombre || !abreviatura) {
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre: nombre || 'Sin nombre',
          abreviatura: abreviatura || 'Sin abreviatura',
          motivo: 'Faltan campos obligatorios (nombre o abreviatura)',
        });
        continue;
      }

      const nombreKey = nombre.toLowerCase();
      const abrevKey = abreviatura.toLowerCase();

      if (
        nombresExistentes.has(nombreKey) ||
        abreviaturasExistentes.has(abrevKey)
      ) {
        omitidosPorDuplicado++;
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura,
          motivo: 'División duplicada (nombre o abreviatura ya registrados)',
        });
        continue;
      }

      try {
        await this.create({ nombre, abreviatura });
        nombresExistentes.add(nombreKey);
        abreviaturasExistentes.add(abrevKey);
        totalInsertados++;
      } catch (error: any) {
        const msg = String(error?.message || error?.response?.message || '');
        omitidosPorDatosInvalidos++;
        detallesErrores.push({
          fila: numeroFila,
          nombre,
          abreviatura,
          motivo: msg || 'Datos inválidos al crear división',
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