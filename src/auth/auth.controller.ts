import {
  Controller,
  Post,
  Patch,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Get,
  Request,
  HttpException,
  BadRequestException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body()
    body: {
      correo_electronico: string;
      contrasena: string;
    },
  ) {
    try {
      return await this.authService.login(body);
    } catch (error: unknown) {
  if (error instanceof HttpException) {
    throw error;
  }
  const mensaje =
    error instanceof Error ? error.message : 'Error al procesar el login';
  throw new HttpException(
    { message: mensaje },
    HttpStatus.UNAUTHORIZED,
  );
}
  }

  @Patch('cambiar-contrasena')
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  async cambiarContrasena(
    @Request() req,
    @Body() body: { nueva_contrasena?: string; nuevaContrasena?: string },
  ) {
    const usuarioId = req.user?.id ?? req.user?.sub;
    const nuevaPassword = body?.nueva_contrasena ?? body?.nuevaContrasena;

    if (!usuarioId) {
      throw new BadRequestException('No se pudo identificar al usuario autenticado');
    }

    if (!nuevaPassword) {
      throw new BadRequestException('Debes proporcionar la nueva contraseña');
    }

    return await this.authService.cambiarContrasena(Number(usuarioId), nuevaPassword);
  }

  @Post('validar-token')
  @HttpCode(HttpStatus.OK)
  async validarToken(@Body() body: { token: string }) {
    try {
      return await this.authService.validarToken(body.token);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        { message: 'Token inválido o expirado' },
        HttpStatus.UNAUTHORIZED,
      );
    }
  }

  @Get('perfil')
  @UseGuards(AuthGuard('jwt'))
  async getPerfil(@Request() req) {
    return req.user;
  }
}