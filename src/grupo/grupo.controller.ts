// src/grupo/grupo.controller.ts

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
  UploadedFile,
  UseInterceptors,
  HttpException,
  HttpStatus,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import type { Response } from 'express';
import { GrupoService } from './grupo.service';
import { CreateGrupoDto } from './dto/create-grupo.dto';
import { UpdateGrupoDto } from './dto/update-grupo.dto';

@ApiTags('grupos')
@Controller('grupos') // La ruta base será /grupos
export class GrupoController {
  constructor(private readonly grupoService: GrupoService) {}

  @Get('plantilla')
  @ApiOperation({
    summary: 'Descarga la plantilla Excel con catálogos desplegables para importar grupos.',
  })
  async descargarPlantilla(@Res() res: Response) {
    try {
      const buffer = await this.grupoService.generarPlantillaExcel();
      res.set({
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="plantilla_grupos.xlsx"',
      });
      return res.send(buffer);
    } catch (error: any) {
      throw new HttpException(
        error?.message || 'No se pudo generar la plantilla de grupos',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // ✅ Endpoint para importar grupos masivamente desde Excel o CSV
  @Post('importar')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Importa grupos masivamente desde un archivo Excel o CSV.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Archivo Excel (.xlsx, .xls) o CSV con el listado de grupos',
        },
      },
    },
  })
  async importarExcel(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string },
  ) {
    if (!file) {
      throw new HttpException('No se ha proporcionado ningún archivo', HttpStatus.BAD_REQUEST);
    }

    try {
      const resultado = await this.grupoService.importarDesdeExcel(file.buffer);
      return {
        message: 'Grupos importados con éxito',
        data: resultado,
      };
    } catch (error: any) {
      throw new HttpException(
        error.message || 'Error al procesar el archivo',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: 'Crea un nuevo grupo.' })
  create(@Body() createGrupoDto: CreateGrupoDto) {
    return this.grupoService.create(createGrupoDto);
  }

  @Get()
  @ApiOperation({ summary: 'Obtiene el listado de todos los grupos.' })
  findAll() {
    return this.grupoService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtiene un grupo por su ID.' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.grupoService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualiza campos de un grupo existente.' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateGrupoDto: UpdateGrupoDto,
  ) {
    return this.grupoService.update(id, updateGrupoDto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Elimina un grupo por su ID.' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.grupoService.remove(id);
  }
}