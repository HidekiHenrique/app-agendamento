import { clearSession, getToken } from './session';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/** Erro devolvido pela API. `code` só vem nos erros que a tela trata à parte. */
export class ApiError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

/**
 * Wrapper simples em cima do fetch. Adiciona automaticamente o header
 * Authorization com o token JWT salvo, e trata erros de forma consistente.
 *
 * Paralelo com o que você faz no jQuery Ajax: em vez de repetir headers e
 * tratamento de erro em cada chamada, centraliza aqui uma vez só.
 */
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => null);

  // 401 com token salvo = sessão expirada: desloga e volta pro login.
  // Sem token (ex: senha errada no login), é só um erro normal.
  if (response.status === 401 && token) {
    clearSession();
    window.location.replace('/');
    throw new Error('Sessão expirada.');
  }

  if (!response.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message || 'Erro inesperado.';
    throw new ApiError(message, data?.code);
  }

  return data as T;
}

export const api = {
  get: <T,>(path: string) => request<T>(path),
  post: <T,>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T,>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T,>(path: string) => request<T>(path, { method: 'DELETE' }),
};
