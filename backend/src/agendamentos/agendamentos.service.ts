import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CriarAgendamentoDto } from './dto/criar-agendamento.dto';
import { CriarAgendamentoClienteDto } from './dto/criar-agendamento-cliente.dto';
import { AtualizarStatusDto } from './dto/atualizar-status.dto';
import { instanteLocal, limitesDoDia, paraDate, partesLocais } from '../common/horario-local';
import { diaFechado, EXPEDIENTE, motivoForaDoExpediente } from './expediente';

type Agendamento = Prisma.AgendamentoGetPayload<{}>;
type Tx = Prisma.TransactionClient;

/**
 * Chave do advisory lock do Postgres que serializa as reservas: só uma
 * transação por vez faz "checa conflito + cria". Volume de um salão é baixo,
 * então um lock global é simples e suficiente.
 */
const LOCK_AGENDA = 7_310_001;

@Injectable()
export class AgendamentosService {
  constructor(private prisma: PrismaService) {}

  /**
   * Lista agendamentos de um dia específico (Visão da Master)
   */
  async listarPorDia(data: string) {
    const { inicio, fim } = limitesDoDia(data);

    return this.prisma.agendamento.findMany({
      where: { dataHora: { gte: inicio, lte: fim } },
      include: { cliente: true, servico: true },
      orderBy: { dataHora: 'asc' },
    });
  }

  /**
   * Lista agendamentos do cliente autenticado (Visão do Cliente)
   */
  async listarPorCliente(clienteId: number) {
    return this.prisma.agendamento.findMany({
      where: { clienteId },
      include: { servico: true },
      orderBy: { dataHora: 'desc' },
    });
  }

  /**
   * Criação de agendamento pela Master. Não aplica regra de expediente:
   * a profissional pode encaixar fora do horário se quiser.
   */
  async criar(dados: CriarAgendamentoDto) {
    const servico = await this.prisma.servico.findUnique({
      where: { id: dados.servicoId },
    });
    if (!servico) {
      throw new NotFoundException('Serviço não encontrado.');
    }

    const inicio = paraDate(dados.dataHora);
    const fim = new Date(inicio.getTime() + servico.duracaoMin * 60_000);

    return this.comLockDaAgenda(async (tx) => {
      await this.garantirSemConflito(tx, inicio, fim);
      return tx.agendamento.create({
        data: {
          clienteId: dados.clienteId,
          servicoId: dados.servicoId,
          dataHora: inicio,
          observacoes: dados.observacoes,
          precoCobrado: servico.preco,
          duracaoMin: servico.duracaoMin,
        },
        include: { cliente: true, servico: true },
      });
    });
  }

  /**
   * Criação de agendamento pelo próprio Cliente autenticado
   */
  async criarPeloCliente(clienteId: number, dados: CriarAgendamentoClienteDto) {
    const servico = await this.prisma.servico.findUnique({
      where: { id: dados.servicoId },
    });
    if (!servico || !servico.ativo) {
      throw new NotFoundException('Serviço não encontrado ou inativo.');
    }

    const inicio = paraDate(dados.dataHora);
    if (inicio.getTime() < Date.now()) {
      throw new BadRequestException('Não é possível agendar em uma data ou horário que já passou.');
    }

    const foraDoExpediente = motivoForaDoExpediente(inicio, servico.duracaoMin);
    if (foraDoExpediente) {
      throw new BadRequestException(foraDoExpediente);
    }

    const fim = new Date(inicio.getTime() + servico.duracaoMin * 60_000);

    return this.comLockDaAgenda(async (tx) => {
      await this.garantirSemConflito(tx, inicio, fim);
      return tx.agendamento.create({
        data: {
          clienteId,
          servicoId: dados.servicoId,
          dataHora: inicio,
          observacoes: dados.observacoes,
          precoCobrado: servico.preco,
          duracaoMin: servico.duracaoMin,
        },
        include: { cliente: true, servico: true },
      });
    });
  }

  /**
   * Cancelamento de agendamento pelo próprio Cliente
   */
  async cancelarPeloCliente(id: number, clienteId: number) {
    const agendamento = await this.prisma.agendamento.findUnique({ where: { id } });
    if (!agendamento) {
      throw new NotFoundException(`Agendamento ${id} não encontrado.`);
    }

    if (agendamento.clienteId !== clienteId) {
      throw new ForbiddenException('Você não tem permissão para cancelar este agendamento.');
    }

    if (agendamento.status === 'cancelado') {
      throw new BadRequestException('Este agendamento já está cancelado.');
    }

    if (agendamento.dataHora.getTime() < Date.now()) {
      throw new BadRequestException('Não é possível cancelar agendamentos passados.');
    }

    return this.prisma.agendamento.update({
      where: { id },
      data: { status: 'cancelado' },
      include: { cliente: true, servico: true },
    });
  }

  /**
   * Atualização de status pela Master (concluir, cancelar, etc)
   */
  async atualizarStatus(id: number, dados: AtualizarStatusDto) {
    const agendamento = await this.prisma.agendamento.findUnique({ where: { id } });
    if (!agendamento) {
      throw new NotFoundException(`Agendamento ${id} não encontrado.`);
    }

    const reativando = agendamento.status === 'cancelado' && dados.status !== 'cancelado';
    if (!reativando) {
      return this.prisma.agendamento.update({
        where: { id },
        data: { status: dados.status },
        include: { cliente: true, servico: true },
      });
    }

    // Enquanto estava cancelado, o horário pode ter sido ocupado por outra pessoa.
    const inicio = agendamento.dataHora;
    const fim = new Date(inicio.getTime() + agendamento.duracaoMin * 60_000);

    return this.comLockDaAgenda(async (tx) => {
      await this.garantirSemConflito(tx, inicio, fim, id);
      return tx.agendamento.update({
        where: { id },
        data: { status: dados.status },
        include: { cliente: true, servico: true },
      });
    });
  }

  /**
   * Calcula horários livres para atendimento (expediente em ./expediente.ts,
   * slots de 30min; o atendimento precisa terminar até o fechamento)
   */
  async obterHorariosDisponiveis(servicoId: number, data: string) {
    const { inicio: inicioDia, fim: fimDia } = limitesDoDia(data);

    const servico = await this.prisma.servico.findUnique({ where: { id: servicoId } });
    if (!servico || !servico.ativo) {
      throw new NotFoundException('Serviço não encontrado ou inativo.');
    }

    const resposta = (horariosDisponiveis: string[]) => ({
      data,
      servicoId: servico.id,
      duracaoMin: servico.duracaoMin,
      horariosDisponiveis,
    });

    if (diaFechado(partesLocais(inicioDia).diaSemana)) {
      return resposta([]);
    }

    const [agendamentosDoDia, bloqueiosDoDia] = await Promise.all([
      this.prisma.agendamento.findMany({
        where: {
          status: { not: 'cancelado' },
          dataHora: { gte: inicioDia, lte: fimDia },
        },
      }),
      this.prisma.bloqueioAgenda.findMany({
        where: {
          inicio: { lte: fimDia },
          fim: { gte: inicioDia },
        },
      }),
    ]);

    const horariosDisponiveis: string[] = [];
    const agora = Date.now();

    for (
      let minutos = EXPEDIENTE.aberturaMin;
      minutos + servico.duracaoMin <= EXPEDIENTE.fechamentoMin;
      minutos += EXPEDIENTE.intervaloMin
    ) {
      const slotInicio = instanteLocal(data, minutos);
      const slotFim = new Date(slotInicio.getTime() + servico.duracaoMin * 60_000);

      if (slotInicio.getTime() <= agora) {
        continue;
      }

      const conflitaAgendamento = agendamentosDoDia.some((ag) => {
        const agInicio = ag.dataHora;
        const agFim = new Date(agInicio.getTime() + ag.duracaoMin * 60_000);
        return slotInicio < agFim && slotFim > agInicio;
      });

      if (conflitaAgendamento) {
        continue;
      }

      const conflitaBloqueio = bloqueiosDoDia.some((b) => {
        return slotInicio < b.fim && slotFim > b.inicio;
      });

      if (conflitaBloqueio) {
        continue;
      }

      const hh = String(Math.floor(minutos / 60)).padStart(2, '0');
      const mm = String(minutos % 60).padStart(2, '0');
      horariosDisponiveis.push(`${hh}:${mm}`);
    }

    return resposta(horariosDisponiveis);
  }

  /**
   * Executa `fn` numa transação segurando o lock da agenda, para que duas
   * reservas simultâneas não passem ambas pela checagem de conflito.
   */
  private comLockDaAgenda<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${LOCK_AGENDA})`);
      return fn(tx);
    });
  }

  /**
   * Checa sobreposição com outros agendamentos e com bloqueios da master
   */
  private async garantirSemConflito(tx: Tx, inicio: Date, fim: Date, ignorarId?: number) {
    const bloqueios = await tx.bloqueioAgenda.findMany({
      where: {
        inicio: { lt: fim },
        fim: { gt: inicio },
      },
    });

    if (bloqueios.length > 0) {
      const motivo = bloqueios[0].motivo ? ` (${bloqueios[0].motivo})` : '';
      throw new BadRequestException(
        `Horário indisponível devido a um bloqueio na agenda da profissional${motivo}.`,
      );
    }

    const candidatos = await tx.agendamento.findMany({
      where: {
        status: { not: 'cancelado' },
        id: ignorarId ? { not: ignorarId } : undefined,
        dataHora: {
          gte: new Date(inicio.getTime() - 24 * 60 * 60_000),
          lt: fim,
        },
      },
    });

    const sobrepoe = candidatos.some((ag: Agendamento) => {
      const agInicio = ag.dataHora;
      const agFim = new Date(agInicio.getTime() + ag.duracaoMin * 60_000);
      return inicio < agFim && fim > agInicio;
    });

    if (sobrepoe) {
      throw new BadRequestException(
        'Já existe um agendamento nesse horário. Escolha outro horário.',
      );
    }
  }
}
