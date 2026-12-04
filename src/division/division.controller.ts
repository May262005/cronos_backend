// src/division/division.controller.ts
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
import { DivisionService } from './division.service';
import { CreateDivisionDto } from './dto/create-division.dto';
import { UpdateDivisionDto } from './dto/update-division.dto';

interface MulterFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@ApiTags('divisiones')
@Controller('divisiones') // La ruta base será /divisiones
export class DivisionController {
  constructor(private readonly divisionService: DivisionService) {}

  @Get('plantilla')
  @ApiOperation({ summary: 'Descarga la plantilla Excel para importar divisiones.' })
  async descargarPlantilla(@Res() res: Response) {
    const buffer = await this.divisionService.generarPlantillaExcel();
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="plantilla_divisiones.xlsx"',
    });
    return res.send(buffer);
  }

  @Post('importar')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Importa divisiones masivamente desde un archivo Excel.' })
  async importarExcel(@UploadedFile() file: MulterFile) {
    if (!file) {
      throw new BadRequestException('No se recibió ningún archivo de Excel.');
    }
    const data = await this.divisionService.importarDesdeExcel(file.buffer);
    return { message: 'Importación procesada', data };
  }

  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: 'Crea una nueva división.' })
  create(@Body() createDivisionDto: CreateDivisionDto) {
    return this.divisionService.create(createDivisionDto);
  }

  @Get()
  @ApiOperation({ summary: 'Obtiene el listado de todas las divisiones.' })
  findAll() {
    return this.divisionService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtiene una división por su ID.' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.divisionService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualiza campos de una división existente.' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDivisionDto: UpdateDivisionDto,
  ) {
    return this.divisionService.update(id, updateDivisionDto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Elimina una división por su ID.' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.divisionService.remove(id);
  }
}