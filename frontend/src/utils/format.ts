/**
 * Datas e valores sempre no fuso e formato do salão, independente de onde
 * o navegador da pessoa estiver.
 */
export const SALON_TIMEZONE = 'America/Sao_Paulo';

const priceFormat = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** "AAAA-MM-DD" de hoje no fuso do salão. */
export function todayISO(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: SALON_TIMEZONE });
}

/** "14:30" a partir de um instante ISO vindo da API. */
export function formatTime(isoInstant: string): string {
  return new Date(isoInstant).toLocaleTimeString('pt-BR', {
    timeZone: SALON_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** "qui., 11/12/2026" a partir de um instante ISO vindo da API. */
export function formatShortDate(isoInstant: string): string {
  return new Date(isoInstant).toLocaleDateString('pt-BR', {
    timeZone: SALON_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Data de calendário "AAAA-MM-DD" por extenso. Usa meio-dia UTC para a data
 * não "voltar um dia" em nenhum fuso.
 */
export function formatCalendarDate(isoDate: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', ...options });
}

/** Só a primeira letra maiúscula: "Sábado, 12 de dezembro" (não "De Dezembro"). */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "R$ 150,00" — aceita o Decimal da API (texto) ou um número. */
export function formatPrice(value: string | number): string {
  return priceFormat.format(Number(value));
}

/** "R$ 150": sem os centavos quando são zero, para espaços pequenos. */
export function formatPriceShort(value: string | number): string {
  return formatPrice(value).replace(/,00$/, '');
}
