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

/** Valida "YYYY-MM-DD" e devolve o instante inicial e final do dia no salão. */
export function dayBounds(date: string | undefined) {
  if (!date || !DATE_REGEX.test(date) || Number.isNaN(new Date(`${date}T00:00:00Z`).getTime())) {
    throw new BadRequestException('Parâmetro "date" deve estar no formato AAAA-MM-DD.');
  }
  const start = new Date(`${date}T00:00:00${OFFSET}`);
  const end = new Date(start.getTime() + 24 * 60 * MINUTE_MS - 1);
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

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * MINUTE_MS);
}

/** Dois intervalos [start, end) se sobrepõem? Encostar (fim == início) não conta. */
export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && aEnd > bStart;
}
