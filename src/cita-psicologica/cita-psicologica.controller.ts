import {
  Controller,
  Post,
  Get,
  Query,
  Body,
  Patch,
  Param,
  UseGuards,
  Request,
  Delete,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import { CitaPsicologicaService } from './cita-psicologica.service';
import { CreateCitaPsicologicaDto } from './dto/create-cita-psicologica.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('citas-psicologia')
@UseGuards(JwtAuthGuard)
export class CitaPsicologicaController {
  constructor(private readonly service: CitaPsicologicaService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async agendar(@Request() req, @Body() dto: CreateCitaPsicologicaDto) {
    return this.service.create(req.user.id, dto);
  }

  @Get('horarios-disponibles')
  async getHorariosDisponibles(
    @Query('id_profesor', ParseIntPipe) idProfesor: number,
    @Query('fecha') fecha: string,
  ) {
    return this.service.getHorariosDisponibles(idProfesor, fecha);
  }

  @Get('mis-citas')
  async getMisCitas(@Request() req) {
    const role = req.user.rol;
    return this.service.findAllByUserId(req.user.id, role);
  }

  @Get('profesor/:id')
  async getCitasByProfesor(@Param('id', ParseIntPipe) idProfesor: number) {
    console.log(`📡 Buscando citas para el psicólogo ID: ${idProfesor}`);
    return this.service.findAllByUserId(idProfesor, 'profesor');
  }

  @Get()
  async findAll() {
  return this.service.findAll(); // o this.citaRepo.find() en tu service
 }

  @Patch(':id/finalizar')
  async finalizarCita(@Param('id', ParseIntPipe) id: number) {
    return this.service.updateEstado(id, 'finalizada');
  }

  @Patch(':id/rechazar')
  async rechazarCita(@Param('id', ParseIntPipe) id: number) {
    return this.service.updateEstado(id, 'rechazada');
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async eliminarCita(@Param('id', ParseIntPipe) id: number) {
    return this.service.eliminar(id);
  }
}