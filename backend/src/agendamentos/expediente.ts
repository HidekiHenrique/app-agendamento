import { partesLocais } from '../common/horario-local';

/** Regras de funcionamento do salão (horário local). */
export const EXPEDIENTE = {
  aberturaMin: 8 * 60, // 08:00
  fechamentoMin: 18 * 60, // 18:00 — o atendimento precisa TERMINAR até aqui
  intervaloMin: 30, // horários começam em :00 ou :30
  /** Dias sem atendimento (0 = domingo … 6 = sábado). */
  diasFechados: [0, 1] as number[], // domingo e segunda
};

export function diaFechado(diaSemana: number) {
  return EXPEDIENTE.diasFechados.includes(diaSemana);
}

/**
 * Retorna o motivo pelo qual o horário não é agendável pelo cliente,
 * ou null se estiver dentro do expediente.
 */
export function motivoForaDoExpediente(inicio: Date, duracaoMin: number): string | null {
  const { minutosDoDia, segundos, diaSemana } = partesLocais(inicio);

  if (diaFechado(diaSemana)) {
    return 'O salão não abre nesse dia da semana.';
  }
  if (segundos !== 0 || minutosDoDia % EXPEDIENTE.intervaloMin !== 0) {
    return `Os horários começam a cada ${EXPEDIENTE.intervaloMin} minutos.`;
  }
  if (minutosDoDia < EXPEDIENTE.aberturaMin || minutosDoDia + duracaoMin > EXPEDIENTE.fechamentoMin) {
    return 'Horário fora do expediente (08:00 às 18:00).';
  }
  return null;
}
