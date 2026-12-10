import { Prisma } from '@prisma/client';

/**
 * Campos do cliente que podem sair na API. Nunca inclui o passwordHash:
 * use isso em todo `include`/`select` de cliente, em vez de `client: true`.
 */
export const PUBLIC_CLIENT_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  notes: true,
  createdAt: true,
} satisfies Prisma.ClientSelect;
