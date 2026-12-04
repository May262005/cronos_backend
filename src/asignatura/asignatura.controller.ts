// src/asignatura/asignatura.controller.ts
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  HttpCode,
  Res,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import type { Response } from 'express';
import { AsignaturaService } from './asignatura.service';
import { CreateAsignaturaDto } from './dto/create-asignatura.dto';
import { UpdateAsignaturaDto } from './dto/update-asignatura.dto';

interface MulterFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@ApiTags('asignaturas')
@Controller('asignaturas')
export class AsignaturaController {
  constructor(private readonly asignaturaService: AsignaturaService) {}

  @Get('plantilla')
  @ApiOperation({ summary: 'Descarga la plantilla Excel para importar asignaturas.' })
  async descargarPlantilla(@Res() res: Response) {
    const buffer = await this.asignaturaService.generarPlantillaExcel();
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="plantilla_asignaturas.xlsx"',
    });
    return res.send(buffer);
  }

  @Post('importar')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Importa asignaturas masivamente desde un archivo Excel.' })
  async importarExcel(@UploadedFile() file: MulterFile) {
    if (!file) {
      throw new BadRequestException('No se recibió ningún archivo de Excel.');
    }
    const data = await this.asignaturaService.importarDesdeExcel(file.buffer);
    return { message: 'Importación procesada', data };
  }

  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: 'Crea una nueva asignatura.' })
  create(@Body() createAsignaturaDto: CreateAsignaturaDto) {
    return this.asignaturaService.create(createAsignaturaDto);
  }

  @Get()
  @ApiOperation({ summary: 'Obtiene el listado de todas las asignaturas.' })
  findAll() {
    return this.asignaturaService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtiene una asignatura por su ID.' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.asignaturaService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualiza campos de una asignatura existente.' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateAsignaturaDto: UpdateAsignaturaDto,
  ) {
    return this.asignaturaService.update(id, updateAsignaturaDto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Elimina una asignatura por su ID.' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.asignaturaService.remove(id);
  }
}