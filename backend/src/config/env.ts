import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Carrega o .env explicitamente e valida as variáveis obrigatórias.
 * Antes, o .env só era lido porque o Prisma Client o carregava como efeito
 * colateral; se a ordem mudasse, JWT_SECRET ficava undefined sem aviso.
 *
 * Variáveis já definidas no ambiente (ex: painel da Vercel) têm prioridade
 * sobre o arquivo.
 */
const envFile = resolve(__dirname, '..', '..', '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Variável de ambiente ${name} não definida (veja backend/.env.example).`);
  }
  return value;
}

export const env = {
  JWT_SECRET: required('JWT_SECRET'),
  ADMIN_EMAIL: required('ADMIN_EMAIL').toLowerCase(),
  ADMIN_PASSWORD_HASH: required('ADMIN_PASSWORD_HASH'),
  /** Origens liberadas no CORS, separadas por vírgula. */
  CORS_ORIGINS: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  PORT: Number(process.env.PORT) || 3000,
};

if (env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET muito curto: use pelo menos 32 caracteres aleatórios.');
}
