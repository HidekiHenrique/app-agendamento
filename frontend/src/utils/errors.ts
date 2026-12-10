/** Mensagem de um erro capturado em try/catch, com texto padrão de reserva. */
export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}
