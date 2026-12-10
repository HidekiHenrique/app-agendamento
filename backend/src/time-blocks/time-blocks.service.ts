import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { dayBounds, toDate } from '../common/local-time';
import { CreateTimeBlockDto } from './dto/create-time-block.dto';

@Injectable()
export class TimeBlocksService {
  constructor(private prisma: PrismaService) {}

  /** Bloqueios que tocam o dia informado; sem data, todos. */
  list(date?: string) {
    const bounds = date ? dayBounds(date) : null;
    return this.prisma.timeBlock.findMany({
      where: bounds ? { startsAt: { lte: bounds.end }, endsAt: { gte: bounds.start } } : undefined,
      orderBy: { startsAt: 'asc' },
    });
  }

  create(data: CreateTimeBlockDto) {
    const startsAt = toDate(data.startsAt);
    const endsAt = toDate(data.endsAt);

    if (endsAt <= startsAt) {
      throw new BadRequestException('O horário final do bloqueio deve ser posterior ao horário inicial.');
    }

    return this.prisma.timeBlock.create({
      data: { startsAt, endsAt, reason: data.reason?.trim() || null },
    });
  }

  async remove(id: number) {
    const exists = await this.prisma.timeBlock.findUnique({ where: { id } });
    if (!exists) {
      throw new NotFoundException(`Bloqueio ${id} não encontrado.`);
    }
    return this.prisma.timeBlock.delete({ where: { id } });
  }
}
