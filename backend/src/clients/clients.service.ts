import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PUBLIC_CLIENT_SELECT } from '../common/client-select';
import { isAdminEmail, normalizeEmail } from '../common/email';
import { hashPassword } from '../auth/password';
import { CreateClientDto } from './dto/create-client.dto';
import { SetCredentialsDto } from './dto/set-credentials.dto';
import { UpdateClientDto } from './dto/update-client.dto';

/** O hash só é lido para saber se o cliente tem login; nunca sai na resposta. */
function withLoginFlag<T extends { passwordHash: string | null }>({ passwordHash, ...client }: T) {
  return { ...client, hasLogin: Boolean(passwordHash) };
}

const EMAIL_IN_USE = 'Este e-mail já está sendo utilizado por outro cliente.';

@Injectable()
export class ClientsService {
  constructor(private prisma: PrismaService) {}

  /** Lista todos os clientes, ou filtra pelo nome quando há busca. */
  async list(search?: string) {
    const term = search?.trim();
    const where: Prisma.ClientWhereInput = term
      ? { name: { contains: term, mode: 'insensitive' } }
      : {};

    const clients = await this.prisma.client.findMany({
      where,
      orderBy: { name: 'asc' },
      take: term ? 20 : undefined,
      select: { ...PUBLIC_CLIENT_SELECT, passwordHash: true },
    });

    return clients.map(withLoginFlag);
  }

  async create(data: CreateClientDto) {
    const email = data.email ? normalizeEmail(data.email) : undefined;
    if (email) {
      await this.assertEmailAvailable(email);
    }
    return this.prisma.client.create({
      data: { ...data, email },
      select: PUBLIC_CLIENT_SELECT,
    });
  }

  /** Edita os dados cadastrais. Login (senha) continua em setCredentials. */
  async update(id: number, data: UpdateClientDto) {
    const client = await this.findOrFail(id);

    let email = data.email;
    if (email === null && client.passwordHash) {
      throw new BadRequestException(
        'Esta cliente tem login online: o e-mail é usado para entrar e não pode ficar vazio.',
      );
    }
    if (email) {
      email = normalizeEmail(email);
      await this.assertEmailAvailable(email, id);
    }

    const updated = await this.prisma.client.update({
      where: { id },
      data: { name: data.name, phone: data.phone, email, notes: data.notes },
      select: { ...PUBLIC_CLIENT_SELECT, passwordHash: true },
    });
    return withLoginFlag(updated);
  }

  async setCredentials(id: number, data: SetCredentialsDto) {
    await this.findOrFail(id);

    const email = normalizeEmail(data.email);
    await this.assertEmailAvailable(email, id);

    await this.prisma.client.update({
      where: { id },
      data: { email, passwordHash: await hashPassword(data.password) },
    });

    return {
      message: 'Login de acesso vinculado ao cliente com sucesso.',
      email,
    };
  }

  private async findOrFail(id: number) {
    const client = await this.prisma.client.findUnique({ where: { id } });
    if (!client) {
      throw new NotFoundException(`Cliente com ID ${id} não encontrado.`);
    }
    return client;
  }

  private async assertEmailAvailable(email: string, exceptClientId?: number) {
    const owner = isAdminEmail(email)
      ? true
      : await this.prisma.client.findFirst({
          where: { email, NOT: exceptClientId ? { id: exceptClientId } : undefined },
        });
    if (owner) {
      throw new ConflictException(EMAIL_IN_USE);
    }
  }
}
