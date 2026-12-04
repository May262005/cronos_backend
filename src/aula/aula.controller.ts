// src/aula/aula.controller.ts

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
import { ApiTags, ApiOperation, ApiResponse, ApiConsumes, ApiBody } from '@nestjs/swagger';
import type { Response } from 'express';
import { AulaService } from './aula.service';
import { CreateAulaDto } from './dto/create-aula.dto';
import { UpdateAulaDto } from './dto/update-aula.dto';
import { Aula } from './entities/aula.entity';

interface MulterFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@ApiTags('aulas')
@Controller('aulas')
export class AulaController {
  constructor(private readonly aulaService: AulaService) {}

  @Get('plantilla')
  @ApiOperation({
    summary: 'Descarga la plantilla Excel con lista desplegable de edificios para importar aulas.',
  })
  async descargarPlantilla(@Res() res: Response) {
    const buffer = await this.aulaService.generarPlantillaExcel();
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="plantilla_aulas.xlsx"',
    });
    return res.send(buffer);
  }

  @Post('importar')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Importa aulas masivamente desde un archivo Excel o CSV.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Archivo Excel (.xlsx, .xls) o CSV con el listado de aulas',
        },
      },
    },
  })
  async importarExcel(@UploadedFile() file: MulterFile) {
    if (!file) {
      throw new BadRequestException('No se recibió ningún archivo de Excel.');
    }
    const resultado = await this.aulaService.importarDesdeExcel(file.buffer);
    return {
      message: 'Importación procesada',
      data: resultado,
    };
  }

  // --- C: CREATE (POST /aulas) ---
  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: 'Crea una nueva aula.' })
  @ApiResponse({ status: 201, description: 'Aula creada con éxito.', type: Aula })
  create(@Body() createAulaDto: CreateAulaDto) {
    return this.aulaService.create(createAulaDto);
  }

  // --- R: READ (GET /aulas) ---
  @Get()
  @ApiOperation({ summary: 'Obtiene el listado de todas las aulas.' })
  @ApiResponse({ status: 200, description: 'Listado de aulas.', type: [Aula] })
  findAll() {
    return this.aulaService.findAll();
  }

  // --- R: READ (GET /aulas/:id) ---
  @Get(':id')
  @ApiOperation({ summary: 'Obtiene un aula por su ID.' })
  @ApiResponse({ status: 200, description: 'Aula encontrada.', type: Aula })
  @ApiResponse({ status: 404, description: 'Aula no encontrada.' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.aulaService.findOne(id);
  }

  // --- U: UPDATE (PATCH /aulas/:id) ---
  @Patch(':id')
  @ApiOperation({ summary: 'Actualiza campos de un aula existente.' })
  @ApiResponse({ status: 200, description: 'Aula actualizada con éxito.', type: Aula })
  @ApiResponse({ status: 404, description: 'Aula no encontrada.' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateAulaDto: UpdateAulaDto,
  ) {
    return this.aulaService.update(id, updateAulaDto);
  }

  // --- D: DELETE (DELETE /aulas/:id) ---
  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Elimina un aula por su ID.' })
  @ApiResponse({ status: 204, description: 'Aula eliminada con éxito.' })
  @ApiResponse({ status: 404, description: 'Aula no encontrada.' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.aulaService.remove(id);
  }
}