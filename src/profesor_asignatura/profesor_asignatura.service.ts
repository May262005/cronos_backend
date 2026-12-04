import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProfesorAsignatura } from './entities/profesor_asignatura.entity';
import { ProfesorAsignaturaGrupo } from '../profesor-asignatura-grupo/entities/profesor-asignatura-grupo.entity'; 
import { CreateProfesorAsignaturaDto } from './dto/create-profesor-asignatura.dto';
import { UpdateProfesorAsignaturaDto } from './dto/update-profesor-asignatura.dto';

@Injectable()
export class ProfesorAsignaturaService {
  constructor(
    @InjectRepository(ProfesorAsignatura)
    private readonly paRepository: Repository<ProfesorAsignatura>,
    @InjectRepository(ProfesorAsignaturaGrupo)
    private readonly pagRepository: Repository<ProfesorAsignaturaGrupo>,
  ) {}

  async create(dto: CreateProfesorAsignaturaDto): Promise<ProfesorAsignatura> {
    return this.paRepository.manager.transaction(async (transactionalEntityManager) => {
      const { id_grupos = [], ...mainData } = dto; 

      const newPa = transactionalEntityManager.create(ProfesorAsignatura, mainData);
      const savedPa = await transactionalEntityManager.save(newPa);

      if (id_grupos.length > 0) {
        const assignments = id_grupos.map((id_grupo) => ({
          id_profesor_asignatura: savedPa.id,
          id_grupo: id_grupo,
        }));
        await transactionalEntityManager.save(ProfesorAsignaturaGrupo, assignments);
      }

      return savedPa;
    });
  }

  async findAll(): Promise<ProfesorAsignatura[]> {
    return this.paRepository.find({
      relations: [
        'profesor',
        'profesor.usuario',
        'asignatura',
        'asignatura.divisiones',
        'periodo',
        'gruposAsignados',
        'gruposAsignados.grupo'
      ],
    });
  }

  async findOne(id: number): Promise<ProfesorAsignatura> {
    const pa = await this.paRepository.findOne({ 
      where: { id: id }, 
      relations: [
        'profesor',
        'profesor.usuario',
        'asignatura',
        'asignatura.divisiones',
        'periodo',
        'gruposAsignados',
        'gruposAsignados.grupo'
      ], 
    }); 
    
    if (!pa) {
      throw new NotFoundException(`ProfesorAsignatura con ID ${id} no encontrado.`);
    }
    return pa;
  }

  async update(id: number, dto: UpdateProfesorAsignaturaDto): Promise<ProfesorAsignatura> {
    return this.paRepository.manager.transaction(async (transactionalEntityManager) => {
      const { id_grupos, ...mainData } = dto;
      await transactionalEntityManager.update(ProfesorAsignatura, id, mainData);
      
      if (id_grupos !== undefined) { 
        await transactionalEntityManager.delete(ProfesorAsignaturaGrupo, { 
          profesorAsignatura: { id: id } 
        });

        if (id_grupos.length > 0) {
          const assignments = id_grupos.map((id_grupo) => ({
            id_profesor_asignatura: id,
            id_grupo: id_grupo,
          }));
          await transactionalEntityManager.save(ProfesorAsignaturaGrupo, assignments);
        }
      }

      return this.findOne(id);
    });
  }

  async remove(id: number): Promise<void> {
    await this.paRepository.manager.transaction(async (transactionalEntityManager) => {
      // horario_clases ya no depende de profesor_asignatura: se alimenta
      // únicamente de asignacion_academica, así que no se toca aquí.

      // 1. Eliminamos las relaciones de los grupos en la tabla intermedia
      await transactionalEntityManager.delete(ProfesorAsignaturaGrupo, { 
        profesorAsignatura: { id: id } 
      });

      // 2. Finalmente eliminamos la asignación principal de profesor_asignatura
      const deletePaResult = await transactionalEntityManager.delete(ProfesorAsignatura, id);

      if (deletePaResult.affected === 0) {
        throw new NotFoundException(`ProfesorAsignatura con ID ${id} no encontrado para eliminar.`);
      }
    });
  }

  async removeAll(): Promise<void> {
    await this.paRepository.manager.transaction(async (transactionalEntityManager) => {
      // horario_clases ya no depende de profesor_asignatura y no se toca aquí.

      // 1. Limpiar la tabla intermedia de grupos
      await transactionalEntityManager.query(`DELETE FROM "profesor_asignatura_grupo"`).catch(() => {});

      // 2. Eliminar todas las asignaciones principales
      await transactionalEntityManager.query(`DELETE FROM "profesor_asignatura"`);
    });
  }
}