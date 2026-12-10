import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CriarBloqueioDto } from './dto/criar-bloqueio.dto';
import { limitesDoDia, paraDate } from '../common/horario-local';

@Injectable()
export class BloqueiosService {
  constructor(private prisma: PrismaService) {}

  async listarPorDia(data?: string) {
    if (!data) {
      return this.prisma.bloqueioAgenda.findMany({
        orderBy: { inicio: 'asc' },
      });
    }

    const { inicio: inicioDia, fim: fimDia } = limitesDoDia(data);

    return this.prisma.bloqueioAgenda.findMany({
      where: {
        inicio: { lte: fimDia },
        fim: { gte: inicioDia },
      },
      orderBy: { inicio: 'asc' },
    });
  }

  async criar(dados: CriarBloqueioDto) {
    const inicio = paraDate(dados.inicio);
    const fim = paraDate(dados.fim);

    if (fim <= inicio) {
      throw new BadRequestException('O horário final do bloqueio deve ser posterior ao horário inicial.');
    }

    return this.prisma.bloqueioAgenda.create({
      data: {
        inicio,
        fim,
        motivo: dados.motivo?.trim() || null,
      },
    });
  }

  async remover(id: number) {
    const existe = await this.prisma.bloqueioAgenda.findUnique({ where: { id } });
    if (!existe) {
      throw new NotFoundException(`Bloqueio ${id} não encontrado.`);
    }

    return this.prisma.bloqueioAgenda.delete({
      where: { id },
    });
  }
}
