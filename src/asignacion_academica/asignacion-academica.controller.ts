import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { AsignacionAcademicaService } from './asignacion-academica.service';
import { CreateAsignacionAcademicaDto } from './dto/create-asignacion-academica.dto';
import { UpdateAsignacionAcademicaDto } from './dto/update-asignacion-academica.dto';

interface MulterFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@Controller('asignacion-academica')
export class AsignacionAcademicaController {
  constructor(private readonly service: AsignacionAcademicaService) {}

  @Get('plantilla')
  async descargarPlantilla(@Res() res: Response) {
    const buffer = await this.service.generarPlantillaExcel();
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition':
        'attachment; filename="plantilla_asignacion_academica.xlsx"',
    });
    return res.send(buffer);
  }

  @Post('importar')
  @UseInterceptors(FileInterceptor('file'))
  async importarExcel(@UploadedFile() file: MulterFile) {
    if (!file) {
      throw new BadRequestException('No se recibió ningún archivo de Excel.');
    }
    const data = await this.service.importarDesdeExcel(file.buffer);
    return { message: 'Importación procesada', data };
  }

  @Post()
  @HttpCode(201)
  create(@Body() dto: CreateAsignacionAcademicaDto) {
    return this.service.create(dto);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Delete('eliminar/todos')
  removeAll() {
    return this.service.removeAll();
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAsignacionAcademicaDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}