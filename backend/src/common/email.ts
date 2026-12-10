import { env } from '../config/env';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** O e-mail da administradora não pode ser usado por nenhum cliente. */
export function isAdminEmail(email: string): boolean {
  return normalizeEmail(email) === env.ADMIN_EMAIL;
}
