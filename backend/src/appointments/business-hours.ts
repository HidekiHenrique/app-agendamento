import { localParts } from '../common/local-time';

/** Regras de funcionamento do salão (horário local). */
export const BUSINESS_HOURS = {
  openMin: 8 * 60, // 08:00
  closeMin: 18 * 60, // 18:00 — o atendimento precisa TERMINAR até aqui
  slotMin: 30, // horários começam em :00 ou :30
  /** Dias sem atendimento (0 = domingo … 6 = sábado). */
  closedWeekdays: [0, 1] as number[], // domingo e segunda
};

export function isClosedDay(weekday: number) {
  return BUSINESS_HOURS.closedWeekdays.includes(weekday);
}

/**
 * Retorna o motivo pelo qual o horário não é agendável pelo cliente,
 * ou null se estiver dentro do expediente.
 */
export function outsideBusinessHoursReason(startsAt: Date, durationMin: number): string | null {
  const { minutesOfDay, hasSeconds, weekday } = localParts(startsAt);

  if (isClosedDay(weekday)) {
    return 'O salão não abre nesse dia da semana.';
  }
  if (hasSeconds || minutesOfDay % BUSINESS_HOURS.slotMin !== 0) {
    return `Os horários começam a cada ${BUSINESS_HOURS.slotMin} minutos.`;
  }
  if (minutesOfDay < BUSINESS_HOURS.openMin || minutesOfDay + durationMin > BUSINESS_HOURS.closeMin) {
    return 'Horário fora do expediente (08:00 às 18:00).';
  }
  return null;
}
