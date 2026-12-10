import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Carrega o .env explicitamente e valida as variáveis obrigatórias.
 * Antes, o .env só era lido porque o Prisma Client o carregava como efeito
 * colateral; se a ordem mudasse, JWT_SECRET ficava undefined sem aviso.
 *
 * Variáveis já definidas no ambiente (ex: Docker) têm prioridade sobre o arquivo.
 */
const arquivo = resolve(__dirname, '..', '..', '.env');
if (existsSync(arquivo)) {
  process.loadEnvFile(arquivo);
}

function obrigatoria(nome: string): string {
  const valor = process.env[nome]?.trim();
  if (!valor) {
    throw new Error(`Variável de ambiente ${nome} não definida (veja backend/.env.example).`);
  }
  return valor;
}

export const env = {
  JWT_SECRET: obrigatoria('JWT_SECRET'),
  MASTER_USER_EMAIL: obrigatoria('MASTER_USER_EMAIL'),
  MASTER_USER_PASSWORD_HASH: obrigatoria('MASTER_USER_PASSWORD_HASH'),
  /** Origens liberadas no CORS, separadas por vírgula. */
  CORS_ORIGINS: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  PORT: Number(process.env.PORT) || 3000,
};

if (env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET muito curto: use pelo menos 32 caracteres aleatórios.');
}
