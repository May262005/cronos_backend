import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuario } from '../auth/entities/usuario.entity';
import { Profesor } from '../profesor/entities/profesor.entity';
import { Estudiante } from '../estudiantes/entities/estudiante.entity';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsuarioService {
  constructor(
    @InjectRepository(Usuario)
    private usuarioRepository: Repository<Usuario>,
  ) {}

  private validarPasswordSegura(password: string) {
    if (typeof password !== 'string' || password.length < 8) {
      throw new BadRequestException('La contraseña debe tener al menos 8 caracteres');
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      throw new BadRequestException(
        'La contraseña debe incluir al menos una mayúscula, una minúscula y un número',
      );
    }
  }

  async obtenerPerfil(id: number) {
    const usuario = await this.usuarioRepository.findOne({
      where: { id },
      relations: ['profesor', 'estudiante', 'estudiante.grupo', 'division', 'turno'],
    });

    if (!usuario) throw new NotFoundException('Usuario no encontrado');

    let extra: Profesor | Estudiante | null = null;

    if (usuario.rol === 'profesor' && usuario.profesor) {
      extra = usuario.profesor;
    }

    if (usuario.rol === 'estudiante' && usuario.estudiante) {
      extra = usuario.estudiante;
    }

    return {
      usuario: {
        ...usuario,
        contrasena: '********',
        passwordVisible: '********',
      },
      extra,
    };
  }

  async actualizarPerfil(id: number, datosActualizar: any) {
    const usuario = await this.usuarioRepository.findOne({
      where: { id },
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (datosActualizar.correo_electronico && datosActualizar.correo_electronico !== usuario.correo_electronico) {
      const correoExistente = await this.usuarioRepository.findOne({
        where: { correo_electronico: datosActualizar.correo_electronico },
      });

      if (correoExistente) {
        throw new BadRequestException('El correo electrónico ya está en uso');
      }
    }

    if (usuario.debe_cambiar_contrasena && !datosActualizar.password) {
      throw new BadRequestException(
        'Debes establecer una nueva contraseña segura antes de actualizar otros datos del perfil',
      );
    }

    if (datosActualizar.nombre) usuario.nombre = datosActualizar.nombre.trim();
    if (datosActualizar.apellido_paterno) usuario.apellido_paterno = datosActualizar.apellido_paterno.trim();
    if (datosActualizar.apellido_materno !== undefined) {
      usuario.apellido_materno = datosActualizar.apellido_materno?.trim() ?? '';
    }
    if (datosActualizar.correo_electronico) {
      usuario.correo_electronico = datosActualizar.correo_electronico.trim();
    }

    if (datosActualizar.password) {
      this.validarPasswordSegura(datosActualizar.password);

      const esIgual = await bcrypt.compare(datosActualizar.password, usuario.contrasena);
      if (esIgual) {
        throw new BadRequestException('La nueva contraseña no puede ser igual a la contraseña actual');
      }

      const salt = await bcrypt.genSalt(10);
      usuario.contrasena = await bcrypt.hash(datosActualizar.password, salt);
      usuario.debe_cambiar_contrasena = false;
    }

    await this.usuarioRepository.save(usuario);

    return {
      mensaje: 'Perfil actualizado correctamente',
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        apellido_paterno: usuario.apellido_paterno,
        apellido_materno: usuario.apellido_materno,
        correo_electronico: usuario.correo_electronico,
        rol: usuario.rol,
        debe_cambiar_contrasena: usuario.debe_cambiar_contrasena,
      },
    };
  }

  async actualizarAvatar(id: number, id_avatar: number) {
    const usuario = await this.usuarioRepository.findOne({ where: { id } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');

    usuario.id_avatar = id_avatar;
    await this.usuarioRepository.save(usuario);

    return { mensaje: 'Avatar actualizado correctamente', id_avatar: usuario.id_avatar };
  }
}