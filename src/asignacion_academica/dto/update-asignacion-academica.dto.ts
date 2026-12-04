import { PartialType } from '@nestjs/mapped-types';
import { CreateAsignacionAcademicaDto } from './create-asignacion-academica.dto';

export class UpdateAsignacionAcademicaDto extends PartialType(
  CreateAsignacionAcademicaDto,
) {}