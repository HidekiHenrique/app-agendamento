import { formatCalendarDate, formatTime, SALON_TIMEZONE } from './format';

/**
 * Telefone vem da API só com dígitos, com DDD e sem o 55 ("11987654321").
 * As regras são as mesmas do backend (backend/src/common/phone.ts).
 */
const PHONE_REGEX = /^[1-9][1-9](9\d{8}|[2-8]\d{7})$/;

export const PHONE_MESSAGE = 'Informe o telefone com DDD, ex: (11) 98765-4321.';

/** Só os dígitos, sem 0 e 55 do começo; null se vazio ou inválido. */
export function normalizePhone(value: string | null | undefined): string | null {
  if (!value) return null;
  let digits = value.replace(/\D/g, '').replace(/^0+/, '');
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  return PHONE_REGEX.test(digits) ? digits : null;
}

/** Campo opcional: vazio vale; preenchido precisa ser um telefone válido. */
export function isValidOptionalPhone(value: string): boolean {
  return value.trim() === '' || normalizePhone(value) !== null;
}

/** "(11) 98765-4321" / "(11) 3234-5678"; texto antigo fora do padrão sai como está. */
export function formatPhone(phone: string | null | undefined): string {
  const digits = normalizePhone(phone);
  if (!digits) return phone ?? '';
  const split = digits.length - 4;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, split)}-${digits.slice(split)}`;
}

/** Link do WhatsApp com a mensagem já escrita; null sem telefone válido. */
export function whatsappLink(phone: string | null | undefined, message: string): string | null {
  const digits = normalizePhone(phone);
  return digits ? `https://wa.me/55${digits}?text=${encodeURIComponent(message)}` : null;
}

/**
 * "Olá, Maria! Passando para confirmar seu horário no dia 12/12 (sábado)
 * às 14:00. Pode confirmar?"
 */
export function confirmationMessage(clientName: string, startsAt: string): string {
  const firstName = clientName.trim().split(/\s+/)[0] || clientName;
  const localDate = new Date(startsAt).toLocaleDateString('en-CA', { timeZone: SALON_TIMEZONE });
  const day = formatCalendarDate(localDate, { day: '2-digit', month: '2-digit' });
  const weekday = formatCalendarDate(localDate, { weekday: 'long' }).replace('-feira', '');
  return `Olá, ${firstName}! Passando para confirmar seu horário no dia ${day} (${weekday}) às ${formatTime(startsAt)}. Pode confirmar?`;
}
