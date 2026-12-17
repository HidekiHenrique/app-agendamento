import { BadRequestException } from '@nestjs/common';

/**
 * Todo horário de negócio (expediente, slots, "dia 10/12") é no fuso do
 * salão, não no fuso do servidor. Em produção o servidor costuma rodar em
 * UTC; se usássemos `new Date('2026-12-10T14:00:00')` direto, 14:00 viraria
 * 14:00 UTC = 11:00 em Brasília.
 *
 * O Brasil não tem horário de verão desde 2019, então o offset é fixo.
 */
export const SALON_TIMEZONE = 'America/Sao_Paulo';
const OFFSET = '-03:00';
const OFFSET_MS = -3 * 60 * 60_000;
const MINUTE_MS = 60_000;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HAS_TIMEZONE_REGEX = /(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * Converte uma data/hora vinda do frontend para Date. Strings sem fuso
 * (ex: "2026-12-10T14:00:00") são interpretadas no horário do salão.
 */
export function toDate(value: string): Date {
  const withTimezone = HAS_TIMEZONE_REGEX.test(value) ? value : `${value}${OFFSET}`;
  const date = new Date(withTimezone);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`Data/hora inválida: "${value}".`);
  }
  return date;
}

const DAY_MS = 24 * 60 * MINUTE_MS;

function assertCalendarDate(value: string | undefined, param: string): asserts value is string {
  // "2026-02-31" passa na regex, mas vira outro dia no Date: compara de volta.
  if (
    !value ||
    !DATE_REGEX.test(value) ||
    Number.isNaN(new Date(`${value}T00:00:00Z`).getTime()) ||
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException(`Parâmetro "${param}" deve ser uma data válida no formato AAAA-MM-DD.`);
  }
}

/** Valida "YYYY-MM-DD" e devolve o instante inicial e final do dia no salão. */
export function dayBounds(date: string | undefined, param = 'date') {
  assertCalendarDate(date, param);
  const start = new Date(`${date}T00:00:00${OFFSET}`);
  const end = new Date(start.getTime() + DAY_MS - 1);
  return { start, end };
}

/**
 * Período de dias inteiros no salão, de "from" a "to" (inclusive).
 * maxDays limita o tamanho da busca.
 */
export function rangeBounds(from: string | undefined, to: string | undefined, maxDays: number) {
  const { start } = dayBounds(from, 'from');
  const { end } = dayBounds(to, 'to');
  if (end < start) {
    throw new BadRequestException('A data final deve ser igual ou posterior à data inicial.');
  }
  const days = Math.round((end.getTime() + 1 - start.getTime()) / DAY_MS);
  if (days > maxDays) {
    throw new BadRequestException(`O período pode ter no máximo ${maxDays} dias.`);
  }
  return { start, end };
}

/** Monta o instante de "date" às "hh:mm" (em minutos do dia) no horário do salão. */
export function localInstant(date: string, minutesOfDay: number): Date {
  return addMinutes(dayBounds(date).start, minutesOfDay);
}

/** Decompõe um instante em data, minutos do dia e dia da semana no salão. */
export function localParts(instant: Date) {
  const local = new Date(instant.getTime() + OFFSET_MS);
  return {
    date: local.toISOString().slice(0, 10),
    minutesOfDay: local.getUTCHours() * 60 + local.getUTCMinutes(),
    hasSeconds: local.getUTCSeconds() !== 0 || local.getUTCMilliseconds() !== 0,
    weekday: local.getUTCDay(), // 0 = domingo
  };
}

/** "14:30" no horário do salão. */
export function formatLocalTime(instant: Date): string {
  return new Date(instant.getTime() + OFFSET_MS).toISOString().slice(11, 16);
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * MINUTE_MS);
}

/** Dois intervalos [start, end) se sobrepõem? Encostar (fim == início) não conta. */
export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && aEnd > bStart;
}
