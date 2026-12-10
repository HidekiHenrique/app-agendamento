import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Matches, ValidateIf } from 'class-validator';

/**
 * Telefone brasileiro guardado só com dígitos, com DDD e sem o 55:
 * "11987654321" (celular) ou "1132345678" (fixo). Assim o link do WhatsApp
 * (wa.me/55 + número) sempre funciona e a exibição formata como quiser.
 */
const PHONE_REGEX = /^[1-9][1-9](9\d{8}|[2-8]\d{7})$/;

export const PHONE_MESSAGE = 'Informe o telefone com DDD, ex: (11) 98765-4321.';

/**
 * Aceita o que a pessoa digitar ("(11) 98765-4321", "+55 11 98765-4321",
 * "011987654321") e devolve só os dígitos, sem 0 e 55 do começo.
 * Texto vazio vira null (apaga o telefone).
 */
export function normalizePhone(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  let digits = value.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return null;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  return digits;
}

/** Campo de telefone opcional: normaliza e valida (DDD + número). */
export function IsBrazilianPhone() {
  return applyDecorators(
    Transform(({ value }) => normalizePhone(value)),
    ValidateIf((_, value) => value !== null && value !== undefined),
    IsString(),
    Matches(PHONE_REGEX, { message: PHONE_MESSAGE }),
  );
}
