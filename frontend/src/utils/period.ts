import { SALON_TIMEZONE } from './format';

/**
 * Contas com datas de calendário "AAAA-MM-DD" (sem hora). Tudo em UTC ao
 * meio-dia, para nenhum fuso fazer a data "pular" um dia.
 */
const toDate = (iso: string) => new Date(`${iso}T12:00:00Z`);
const toISO = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toISO(date);
}

/** 0 = domingo … 6 = sábado. */
export function weekday(iso: string): number {
  return toDate(iso).getUTCDay();
}

/** Semana de domingo a sábado que contém a data. */
export function weekRange(iso: string) {
  const from = addDays(iso, -weekday(iso));
  return { from, to: addDays(from, 6) };
}

/** Primeiro e último dia do mês da data. */
export function monthRange(iso: string) {
  const from = `${iso.slice(0, 7)}-01`;
  const next = toDate(from);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { from, to: addDays(toISO(next), -1) };
}

/** Mesmo dia (ou o último dia possível) N meses depois/antes. */
export function addMonths(iso: string, months: number): string {
  const date = toDate(`${iso.slice(0, 7)}-01`);
  date.setUTCMonth(date.getUTCMonth() + months);
  const { to } = monthRange(toISO(date));
  const day = Math.min(Number(iso.slice(8, 10)), Number(to.slice(8, 10)));
  return `${toISO(date).slice(0, 8)}${String(day).padStart(2, '0')}`;
}

/** Todas as datas de "from" a "to" (inclusive). */
export function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

/** Dias da semana a partir de domingo, para cabeçalhos de calendário. */
export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Domingo e segunda o salão não abre (igual a backend/src/appointments/business-hours.ts). */
export const CLOSED_WEEKDAYS = [0, 1];

/** Data local (AAAA-MM-DD, no fuso do salão) de um instante da API. */
export function localDateOf(isoInstant: string): string {
  return new Date(isoInstant).toLocaleDateString('en-CA', { timeZone: SALON_TIMEZONE });
}
