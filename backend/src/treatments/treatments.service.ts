import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTreatmentDto } from './dto/create-treatment.dto';
import { UpdateTreatmentDto } from './dto/update-treatment.dto';

@Injectable()
export class TreatmentsService {
  constructor(private prisma: PrismaService) {}

  listActive() {
    // equivale a: SELECT * FROM Servico WHERE ativo = true ORDER BY nome
    return this.prisma.treatment.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });
  }

  create(data: CreateTreatmentDto) {
    return this.prisma.treatment.create({ data });
  }

  async update(id: number, data: UpdateTreatmentDto) {
    await this.findOrFail(id);
    // Importante: isso NÃO altera agendamentos já criados, porque eles
    // guardam seu próprio snapshot de preço/duração (chargedPrice,
    // durationMin no Appointment). Só afeta agendamentos criados DAQUI PRA
    // FRENTE.
    return this.prisma.treatment.update({ where: { id }, data });
  }

  async deactivate(id: number) {
    await this.findOrFail(id);
    // "soft delete" - não apaga do banco, só marca como inativo.
    // Importante porque agendamentos antigos ainda referenciam esse serviço.
    return this.prisma.treatment.update({ where: { id }, data: { active: false } });
  }

  private async findOrFail(id: number) {
    const treatment = await this.prisma.treatment.findUnique({ where: { id } });
    if (!treatment) {
      throw new NotFoundException(`Serviço ${id} não encontrado.`);
    }
    return treatment;
  }
}
