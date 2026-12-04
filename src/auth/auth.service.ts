import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { Usuario } from './entities/usuario.entity';
import { Profesor } from '../profesor/entities/profesor.entity';
import { Estudiante } from '../estudiantes/entities/estudiante.entity';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,

    @InjectRepository(Profesor)
    private readonly profesorRepository: Repository<Profesor>,

    @InjectRepository(Estudiante)
    private readonly estudianteRepository: Repository<Estudiante>,

    private readonly jwtService: JwtService,
  ) {}

  private validarPasswordSegura(password: string) {
    if (typeof password !== 'string' || password.length < 8) {
      throw new BadRequestException(
        'La contraseña debe tener al menos 8 caracteres',
      );
    }
    if (
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      throw new BadRequestException(
        'La contraseña debe incluir al menos una letra mayúscula, una minúscula y un número',
      );
    }
  }

  async login(datos: { correo_electronico: string; contrasena: string }) {
    try {
      const correoLimpio = datos.correo_electronico?.trim().toLowerCase();
      const usuario = await this.usuarioRepository.findOne({
        where: { correo_electronico: correoLimpio },
        relations: ['division', 'turno'],
      });

      if (!usuario) throw new UnauthorizedException('Usuario no encontrado');

      const passwordValido = await bcrypt.compare(
        datos.contrasena,
        usuario.contrasena,
      );
      if (!passwordValido) {
        throw new UnauthorizedException('Contraseña incorrecta');
      }

      let id_rol: number | null = null;
      let extraData: Record<string, any> = {};

      if (usuario.rol === 'profesor') {
        const profesor = await this.profesorRepository.findOne({
          where: { id_usuario: usuario.id },
        });
        id_rol = profesor ? profesor.id : null;
      } else if (usuario.rol === 'estudiante') {
        const estudiante = await this.estudianteRepository.findOne({
          where: { id_usuario: usuario.id },
        });
        id_rol = estudiante ? estudiante.id : null;
      } else if (usuario.rol === 'admin') {
        extraData = {
          id_division: usuario.id_division,
          id_turno: usuario.id_turno,
          nombre_division: usuario.division?.nombre ?? null,
          abreviatura_division: usuario.division?.abreviatura ?? null,
          nombre_turno: usuario.turno?.nombre ?? null,
        };
      }

      const payload = {
        sub: usuario.id,
        rol: usuario.rol,
        id_division: usuario.id_division ?? null,
        id_turno: usuario.id_turno ?? null,
      };
      const token = await this.jwtService.signAsync(payload);

      return {
        id: usuario.id,
        id_rol,
        nombre: usuario.nombre,
        apellido_paterno: usuario.apellido_paterno,
        apellido_materno: usuario.apellido_materno,
        correo_electronico: usuario.correo_electronico,
        rol: usuario.rol,
        token,
        id_avatar: usuario.id_avatar,
        debe_cambiar_contrasena: Boolean(usuario.debe_cambiar_contrasena),
        id_division: usuario.id_division ?? null,
        id_turno: usuario.id_turno ?? null,
        nombre_division: usuario.division?.nombre ?? null,
        abreviatura_division: usuario.division?.abreviatura ?? null,
        nombre_turno: usuario.turno?.nombre ?? null,
        ...extraData,
      };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new BadRequestException('Error al procesar el login');
    }
  }

  async cambiarContrasena(usuarioId: number, nuevaContrasena: string) {
    const usuario = await this.usuarioRepository.findOne({
      where: { id: usuarioId },
    });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');

    this.validarPasswordSegura(nuevaContrasena);

    const esMismaPassword = await bcrypt.compare(
      nuevaContrasena,
      usuario.contrasena,
    );
    if (esMismaPassword) {
      throw new BadRequestException(
        'La nueva contraseña no puede ser igual a la contraseña actual',
      );
    }

    const hashedPassword = await bcrypt.hash(nuevaContrasena, 10);
    usuario.contrasena = hashedPassword;
    usuario.debe_cambiar_contrasena = false;

    await this.usuarioRepository.save(usuario);
    return {
      message: 'Contraseña actualizada correctamente',
      debe_cambiar_contrasena: false,
    };
  }

  async validarToken(token: string) {
    try {
      const payload = await this.jwtService.verifyAsync(token);

      const usuario = await this.usuarioRepository.findOne({
        where: { id: payload.sub },
        relations: ['division', 'turno'],
      });

      if (!usuario) throw new UnauthorizedException('Token inválido');

      return {
        id: usuario.id,
        nombre: usuario.nombre,
        correo_electronico: usuario.correo_electronico,
        rol: usuario.rol,
        id_division: usuario.id_division,
        id_turno: usuario.id_turno,
        nombre_division: usuario.division?.nombre ?? null,
        nombre_turno: usuario.turno?.nombre ?? null,
        debe_cambiar_contrasena: Boolean(usuario.debe_cambiar_contrasena),
      };
    } catch {
      throw new UnauthorizedException('Token inválido o expirado');
    }
  }
}