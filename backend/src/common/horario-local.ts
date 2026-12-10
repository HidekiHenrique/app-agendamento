import { BadRequestException } from '@nestjs/common';

/**
 * Todo horário de negócio (expediente, slots, "dia 10/12") é no fuso do
 * salão, não no fuso do servidor. Em produção o servidor costuma rodar em
 * UTC; se usássemos `new Date('2026-12-10T14:00:00')` direto, 14:00 viraria
 * 14:00 UTC = 11:00 em Brasília.
 *
 * O Brasil não tem horário de verão desde 2019, então o offset é fixo.
 */
export const FUSO_SALAO = 'America/Sao_Paulo';
const OFFSET = '-03:00';
const OFFSET_MS = -3 * 60 * 60_000;

const DATA_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TEM_FUSO_REGEX = /(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * Converte uma data/hora vinda do frontend para Date. Strings sem fuso
 * (ex: "2026-12-10T14:00:00") são interpretadas no horário do salão.
 */
export function paraDate(valor: string): Date {
  const comFuso = TEM_FUSO_REGEX.test(valor) ? valor : `${valor}${OFFSET}`;
  const d = new Date(comFuso);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestException(`Data/hora inválida: "${valor}".`);
  }
  return d;
}

/** Valida "YYYY-MM-DD" e devolve o instante inicial e final do dia no salão. */
export function limitesDoDia(data: string | undefined) {
  if (!data || !DATA_REGEX.test(data) || Number.isNaN(new Date(`${data}T00:00:00Z`).getTime())) {
    throw new BadRequestException('Parâmetro "data" deve estar no formato AAAA-MM-DD.');
  }
  const inicio = new Date(`${data}T00:00:00${OFFSET}`);
  const fim = new Date(inicio.getTime() + 24 * 60 * 60_000 - 1);
  return { inicio, fim };
}

/** Monta o instante de "data" às "hh:mm" no horário do salão. */
export function instanteLocal(data: string, minutosDoDia: number): Date {
  return new Date(limitesDoDia(data).inicio.getTime() + minutosDoDia * 60_000);
}

/** Decompõe um instante em data, minutos do dia e dia da semana no salão. */
export function partesLocais(d: Date) {
  const local = new Date(d.getTime() + OFFSET_MS);
  return {
    data: local.toISOString().slice(0, 10),
    minutosDoDia: local.getUTCHours() * 60 + local.getUTCMinutes(),
    segundos: local.getUTCSeconds() + local.getUTCMilliseconds(),
    diaSemana: local.getUTCDay(), // 0 = domingo
  };
}
