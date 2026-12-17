import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentMethod, Prisma, Treatment } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PUBLIC_CLIENT_SELECT } from '../common/client-select';
import { addMinutes, dayBounds, formatLocalTime, localInstant, localParts, overlaps, rangeBounds, toDate } from '../common/local-time';
import { BUSINESS_HOURS, isClosedDay, outsideBusinessHoursReason } from './business-hours';
import { CreateAppointmentDto, CreateOwnAppointmentDto } from './dto/create-appointment.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { HistoryQueryDto } from './dto/history-query.dto';

type Tx = Prisma.TransactionClient;

/** O que acompanha um agendamento nas respostas (sem o hash da senha do cliente). */
const APPOINTMENT_INCLUDE = {
  client: { select: PUBLIC_CLIENT_SELECT },
  treatment: true,
} satisfies Prisma.AppointmentInclude;

/**
 * Chave do advisory lock do Postgres que serializa as reservas: só uma
 * transação por vez faz "checa conflito + cria". Volume de um salão é baixo,
 * então um lock global é simples e suficiente.
 */
const SCHEDULE_LOCK_KEY = 7_310_001;

/** Nenhum atendimento dura mais que isso; limita a busca por sobreposição. */
const MAX_LOOKBACK_MIN = 24 * 60;

/** Limites de período: calendário (semana/mês com folga), extrato (1 ano). */
const CALENDAR_MAX_DAYS = 42;
const SUMMARY_MAX_DAYS = 366;
const HISTORY_PAGE_SIZE = 30;

/**
 * O que fazer se o horário sobrepõe outro atendimento:
 * - forbid: recusa, sem dizer de quem é (cliente);
 * - ask: recusa com 409 e os detalhes, para a administradora decidir;
 * - allow: aceita (encaixe confirmado pela administradora).
 */
type OverlapPolicy = 'forbid' | 'ask' | 'allow';

/** Código no corpo do 409; o frontend usa para oferecer o encaixe. */
const OVERLAP_ERROR_CODE = 'APPOINTMENT_OVERLAP';

const endOf = (a: { startsAt: Date; durationMin: number }) => addMinutes(a.startsAt, a.durationMin);

@Injectable()
export class AppointmentsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Lista agendamentos de um dia específico (visão da administradora)
   */
  listByDay(date: string) {
    const { start, end } = dayBounds(date);
    return this.prisma.appointment.findMany({
      where: { startsAt: { gte: start, lte: end } },
      include: APPOINTMENT_INCLUDE,
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });
  }

  /**
   * Agendamentos de um período (visões semanal e mensal da administradora).
   */
  listByRange(from: string, to: string) {
    const { start, end } = rangeBounds(from, to, CALENDAR_MAX_DAYS);
    return this.prisma.appointment.findMany({
      where: { startsAt: { gte: start, lte: end } },
      include: APPOINTMENT_INCLUDE,
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });
  }

  /**
   * Histórico paginado, do mais recente para o mais antigo. Filtros opcionais
   * de período, status e cliente.
   */
  async history({ from, to, status, clientId, page = 1 }: HistoryQueryDto) {
    const startsAt: Prisma.DateTimeFilter = {};
    if (from) startsAt.gte = dayBounds(from, 'from').start;
    if (to) startsAt.lte = dayBounds(to, 'to').end;
    if (startsAt.gte && startsAt.lte && startsAt.lte < startsAt.gte) {
      throw new BadRequestException('A data final deve ser igual ou posterior à data inicial.');
    }

    const where: Prisma.AppointmentWhereInput = { startsAt, status, clientId };
    const [total, items] = await Promise.all([
      this.prisma.appointment.count({ where }),
      this.prisma.appointment.findMany({
        where,
        include: APPOINTMENT_INCLUDE,
        orderBy: [{ startsAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * HISTORY_PAGE_SIZE,
        take: HISTORY_PAGE_SIZE,
      }),
    ]);
    return { items, total, page, pageSize: HISTORY_PAGE_SIZE };
  }

  /**
   * Extrato: soma dos atendimentos CONCLUÍDOS no período, com o total por
   * serviço, por forma de pagamento e por dia. Usa o preço cobrado (chargedPrice), não o preço atual.
   */
  async summary(from: string, to: string) {
    const { start, end } = rangeBounds(from, to, SUMMARY_MAX_DAYS);
    const appointments = await this.prisma.appointment.findMany({
      where: { status: 'completed', startsAt: { gte: start, lte: end } },
      select: {
        startsAt: true,
        chargedPrice: true,
        paymentMethod: true,
        treatment: { select: { id: true, name: true } },
      },
      orderBy: { startsAt: 'asc' },
    });

    // Decimal em todas as somas: com número de ponto flutuante, centavos se perdem.
    const zero = new Prisma.Decimal(0);
    let total = zero;
    const byTreatment = new Map<number, { treatmentId: number; name: string; count: number; total: Prisma.Decimal }>();
    // Chave null = concluído antes de existir a forma de pagamento ("Não informado").
    const byPaymentMethod = new Map<
      PaymentMethod | null,
      { paymentMethod: PaymentMethod | null; count: number; total: Prisma.Decimal }
    >();
    const byDay = new Map<string, { date: string; count: number; total: Prisma.Decimal }>();

    for (const a of appointments) {
      total = total.plus(a.chargedPrice);

      const t = byTreatment.get(a.treatment.id) ?? { treatmentId: a.treatment.id, name: a.treatment.name, count: 0, total: zero };
      byTreatment.set(a.treatment.id, { ...t, count: t.count + 1, total: t.total.plus(a.chargedPrice) });

      const p = byPaymentMethod.get(a.paymentMethod) ?? { paymentMethod: a.paymentMethod, count: 0, total: zero };
      byPaymentMethod.set(a.paymentMethod, { ...p, count: p.count + 1, total: p.total.plus(a.chargedPrice) });

      const date = localParts(a.startsAt).date;
      const d = byDay.get(date) ?? { date, count: 0, total: zero };
      byDay.set(date, { ...d, count: d.count + 1, total: d.total.plus(a.chargedPrice) });
    }

    const money = (value: Prisma.Decimal) => value.toFixed(2);
    return {
      from,
      to,
      count: appointments.length,
      total: money(total),
      byTreatment: [...byTreatment.values()]
        .sort((a, b) => b.total.comparedTo(a.total))
        .map((t) => ({ ...t, total: money(t.total) })),
      // Maior total primeiro; "Não informado" sempre por último.
      byPaymentMethod: [...byPaymentMethod.values()]
        .sort(
          (a, b) =>
            Number(a.paymentMethod === null) - Number(b.paymentMethod === null) || b.total.comparedTo(a.total),
        )
        .map((p) => ({ ...p, total: money(p.total) })),
      byDay: [...byDay.values()].map((d) => ({ ...d, total: money(d.total) })),
    };
  }

  /**
   * Lista agendamentos do cliente autenticado
   */
  listByClient(clientId: number) {
    return this.prisma.appointment.findMany({
      where: { clientId },
      include: { treatment: true },
      orderBy: { startsAt: 'desc' },
    });
  }

  /**
   * Criação pela administradora. Não aplica regra de expediente: a
   * profissional pode encaixar fora do horário se quiser. Com allowOverlap,
   * também pode encaixar em cima de outro atendimento.
   */
  async createByAdmin(data: CreateAppointmentDto) {
    const [treatment, client] = await Promise.all([
      this.prisma.treatment.findUnique({ where: { id: data.treatmentId } }),
      this.prisma.client.findUnique({ where: { id: data.clientId } }),
    ]);
    if (!treatment) {
      throw new NotFoundException('Serviço não encontrado.');
    }
    if (!client) {
      throw new NotFoundException('Cliente não encontrado.');
    }

    return this.book(data.clientId, treatment, toDate(data.startsAt), data.allowOverlap ? 'allow' : 'ask', data.notes);
  }

  /**
   * Criação pelo próprio cliente autenticado
   */
  async createByClient(clientId: number, data: CreateOwnAppointmentDto) {
    const treatment = await this.findActiveTreatment(data.treatmentId);

    const startsAt = toDate(data.startsAt);
    if (startsAt.getTime() < Date.now()) {
      throw new BadRequestException('Não é possível agendar em uma data ou horário que já passou.');
    }

    const outsideReason = outsideBusinessHoursReason(startsAt, treatment.durationMin);
    if (outsideReason) {
      throw new BadRequestException(outsideReason);
    }

    return this.book(clientId, treatment, startsAt, 'forbid', data.notes);
  }

  /**
   * Cancelamento pelo próprio cliente
   */
  async cancelByClient(id: number, clientId: number) {
    const appointment = await this.findOrFail(id);

    if (appointment.clientId !== clientId) {
      throw new ForbiddenException('Você não tem permissão para cancelar este agendamento.');
    }
    if (appointment.status === 'canceled') {
      throw new BadRequestException('Este agendamento já está cancelado.');
    }
    if (appointment.startsAt.getTime() < Date.now()) {
      throw new BadRequestException('Não é possível cancelar agendamentos passados.');
    }

    return this.setStatus(this.prisma, id, 'canceled');
  }

  /**
   * Atualização de status pela administradora (concluir, cancelar, reativar).
   * Concluir de novo um atendimento já concluído corrige a forma de pagamento.
   */
  async updateStatus(id: number, { status, paymentMethod, allowOverlap }: UpdateStatusDto) {
    const appointment = await this.findOrFail(id);

    const reactivating = appointment.status === 'canceled' && status !== 'canceled';
    if (!reactivating) {
      return this.setStatus(this.prisma, id, status, paymentMethod);
    }

    // Enquanto estava cancelado, o horário pode ter sido ocupado por outra pessoa.
    return this.withScheduleLock(async (tx) => {
      await this.assertNoConflict(tx, appointment.startsAt, endOf(appointment), allowOverlap ? 'allow' : 'ask', id);
      return this.setStatus(tx, id, status, paymentMethod);
    });
  }

  /**
   * Horários livres para o serviço no dia (regras em ./business-hours.ts).
   */
  async getAvailableSlots(treatmentId: number, date: string) {
    const { start: dayStart, end: dayEnd } = dayBounds(date);
    const treatment = await this.findActiveTreatment(treatmentId);

    const slots: string[] = [];
    const response = () => ({ date, treatmentId, durationMin: treatment.durationMin, slots });

    if (isClosedDay(localParts(dayStart).weekday)) {
      return response();
    }

    const [appointments, blocks] = await Promise.all([
      this.prisma.appointment.findMany({
        where: { status: { not: 'canceled' }, startsAt: { gte: dayStart, lte: dayEnd } },
      }),
      this.prisma.timeBlock.findMany({
        where: { startsAt: { lte: dayEnd }, endsAt: { gte: dayStart } },
      }),
    ]);

    const now = Date.now();
    for (
      let minutes = BUSINESS_HOURS.openMin;
      minutes + treatment.durationMin <= BUSINESS_HOURS.closeMin;
      minutes += BUSINESS_HOURS.slotMin
    ) {
      const slotStart = localInstant(date, minutes);
      const slotEnd = addMinutes(slotStart, treatment.durationMin);

      const busy =
        slotStart.getTime() <= now ||
        appointments.some((a) => overlaps(slotStart, slotEnd, a.startsAt, endOf(a))) ||
        blocks.some((b) => overlaps(slotStart, slotEnd, b.startsAt, b.endsAt));

      if (!busy) {
        const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
        const mm = String(minutes % 60).padStart(2, '0');
        slots.push(`${hh}:${mm}`);
      }
    }

    return response();
  }

  /** Checa conflito e cria o agendamento, tudo sob o lock da agenda. */
  private book(clientId: number, treatment: Treatment, startsAt: Date, overlap: OverlapPolicy, notes?: string) {
    return this.withScheduleLock(async (tx) => {
      await this.assertNoConflict(tx, startsAt, addMinutes(startsAt, treatment.durationMin), overlap);
      return tx.appointment.create({
        data: {
          clientId,
          treatmentId: treatment.id,
          startsAt,
          notes,
          chargedPrice: treatment.price,
          durationMin: treatment.durationMin,
        },
        include: APPOINTMENT_INCLUDE,
      });
    });
  }

  /** Só atendimento concluído tem forma de pagamento; nos demais ela é apagada. */
  private setStatus(db: Tx, id: number, status: UpdateStatusDto['status'], paymentMethod?: PaymentMethod) {
    return db.appointment.update({
      where: { id },
      data: { status, paymentMethod: status === 'completed' ? paymentMethod : null },
      include: APPOINTMENT_INCLUDE,
    });
  }

  private async findOrFail(id: number) {
    const appointment = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appointment) {
      throw new NotFoundException(`Agendamento ${id} não encontrado.`);
    }
    return appointment;
  }

  private async findActiveTreatment(id: number) {
    const treatment = await this.prisma.treatment.findUnique({ where: { id } });
    if (!treatment || !treatment.active) {
      throw new NotFoundException('Serviço não encontrado ou inativo.');
    }
    return treatment;
  }

  /**
   * Executa `fn` numa transação segurando o lock da agenda, para que duas
   * reservas simultâneas não passem ambas pela checagem de conflito.
   */
  private async withScheduleLock<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SCHEDULE_LOCK_KEY}::bigint)`;
          return fn(tx);
        },
        // Com várias reservas ao mesmo tempo, cada uma espera a anterior
        // liberar o lock; o padrão do Prisma (5s) é curto para isso.
        { maxWait: 10_000, timeout: 20_000 },
      );
    } catch (err) {
      // P2028 = transação expirou esperando a vez. Nada foi gravado.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2028') {
        throw new ConflictException('A agenda está movimentada agora. Tente novamente em alguns segundos.');
      }
      throw err;
    }
  }

  /**
   * Checa sobreposição com bloqueios da agenda (sempre recusa) e com outros
   * agendamentos (conforme a política).
   */
  private async assertNoConflict(tx: Tx, startsAt: Date, endsAt: Date, overlap: OverlapPolicy, ignoreId?: number) {
    const block = await tx.timeBlock.findFirst({
      where: { startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
    });
    if (block) {
      const reason = block.reason ? ` (${block.reason})` : '';
      throw new BadRequestException(
        `Horário indisponível devido a um bloqueio na agenda da profissional${reason}.`,
      );
    }

    if (overlap === 'allow') return;

    const candidates = await tx.appointment.findMany({
      where: {
        status: { not: 'canceled' },
        id: ignoreId ? { not: ignoreId } : undefined,
        startsAt: { gte: addMinutes(startsAt, -MAX_LOOKBACK_MIN), lt: endsAt },
      },
      include: { client: { select: { name: true } }, treatment: { select: { name: true } } },
      orderBy: { startsAt: 'asc' },
    });

    const conflicts = candidates.filter((a) => overlaps(startsAt, endsAt, a.startsAt, endOf(a)));
    if (conflicts.length === 0) return;

    if (overlap === 'forbid') {
      throw new BadRequestException('Já existe um agendamento nesse horário. Escolha outro horário.');
    }
    const details = conflicts.map(
      (a) => `${a.client.name}, ${a.treatment.name} (${formatLocalTime(a.startsAt)} às ${formatLocalTime(endOf(a))})`,
    );
    throw new ConflictException({
      statusCode: 409,
      code: OVERLAP_ERROR_CODE,
      message: `Esse horário sobrepõe: ${details.join('; ')}.`,
    });
  }
}
