import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Client } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { env } from '../config/env';
import { isAdminEmail, normalizeEmail } from '../common/email';
import { AuthUser } from './auth-user';
import { hashPassword, verifyPassword } from './password';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';

const INVALID_CREDENTIALS = 'E-mail ou senha inválidos.';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
  ) {}

  /**
   * Login único: o papel (admin ou cliente) é descoberto pelo e-mail.
   * A administradora tem as credenciais no .env; clientes ficam no banco.
   * Toda falha devolve a mesma mensagem, para não revelar se o e-mail existe.
   */
  async login({ email, password }: LoginDto) {
    if (isAdminEmail(email)) {
      if (!(await verifyPassword(password, env.ADMIN_PASSWORD_HASH))) {
        throw new UnauthorizedException(INVALID_CREDENTIALS);
      }
      return this.createSession({ sub: 'admin', role: 'admin', email: env.ADMIN_EMAIL });
    }

    const client = await this.prisma.client.findUnique({ where: { email: normalizeEmail(email) } });
    if (!(await verifyPassword(password, client?.passwordHash))) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    return this.createClientSession(client!);
  }

  /**
   * Autocadastro de cliente pelo site
   */
  async signup(data: SignupDto) {
    const email = normalizeEmail(data.email);
    const existing = isAdminEmail(email)
      ? { passwordHash: 'admin' }
      : await this.prisma.client.findUnique({ where: { email } });

    if (existing) {
      if (!existing.passwordHash) {
        throw new ConflictException(
          'Este e-mail já foi pré-cadastrado no salão. Entre em contato com a profissional para vincular sua conta e definir sua senha.',
        );
      }
      throw new ConflictException('Este e-mail já está cadastrado. Por favor, faça login.');
    }

    const client = await this.prisma.client.create({
      data: {
        name: data.name.trim(),
        email,
        passwordHash: await hashPassword(data.password),
        phone: data.phone?.trim() || null,
      },
    });

    return this.createClientSession(client);
  }

  private createClientSession(client: Client) {
    return this.createSession({
      sub: client.id,
      role: 'client',
      clientId: client.id,
      name: client.name,
      email: client.email!,
    });
  }

  private async createSession(user: AuthUser) {
    return {
      accessToken: await this.jwtService.signAsync({ ...user }),
      user: {
        id: user.clientId,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
}
