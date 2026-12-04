import { Controller, Post, Get, Patch, Delete, Body, Param, Req, HttpCode, HttpStatus, ParseIntPipe, Query } from '@nestjs/common';
import { AsesoriasService } from './asesorias.service';
import { CreateAsesoriaDto } from './dto/create-asesoria.dto';

@Controller('asesorias')
export class AsesoriasController {
  constructor(private readonly asesoriasService: AsesoriasService) {}

  @Post('agendar')
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateAsesoriaDto, @Req() req: any) {
    console.log('=== ENDPOINT AGENDAR ASESORÍA ===');
    // El id_rol viene en el body desde el frontend
    const idEstudiante = dto.id_estudiante;
    console.log('ID Estudiante (id_rol):', idEstudiante);
    console.log('DTO:', dto);
    
    if (!idEstudiante) {
      return { error: 'No se proporcionó ID de estudiante' };
    }
    
    return await this.asesoriasService.create(idEstudiante, dto);
  }

  @Get('estudiante/:id')
  async getByStudentId(@Param('id', ParseIntPipe) idEstudiante: number) {
    console.log('=== ENDPOINT ESTUDIANTE ASESORÍAS ===');
    console.log('ID Estudiante:', idEstudiante);
    return await this.asesoriasService.findByStudentId(idEstudiante);
  }

  @Get('horarios-disponibles')
  async getHorariosDisponibles(
    @Query('id_profesor', ParseIntPipe) idProfesor: number,
    @Query('fecha') fecha: string
  ) {
    return await this.asesoriasService.getHorariosDisponibles(idProfesor, fecha);
  }

  @Get('profesor/:id')
  async getByProfessor(@Param('id', ParseIntPipe) idProfesor: number) {
    return await this.asesoriasService.findByProfessor(idProfesor);
  }

  @Get()
  async findAll() {
  return await this.asesoriasService.findAll(); // o this.asesoriaRepo.find() en tu service
}

  @Patch(':id/completar')
  async completarAsesoria(@Param('id', ParseIntPipe) id: number) {
    return await this.asesoriasService.marcarComoCompletada(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async eliminarAsesoria(@Param('id', ParseIntPipe) id: number) {
    return await this.asesoriasService.eliminar(id);
  }
}