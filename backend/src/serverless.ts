// Ponto de entrada na Vercel (chamado por api/index.js).
// Cada requisição chama a função exportada; a aplicação Nest é montada só na
// primeira e reaproveitada enquanto a instância da função continuar ligada.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './app.factory';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

let handlerPromise: Promise<Handler> | undefined;

async function buildHandler(): Promise<Handler> {
  const app = await createApp();
  await app.init();
  return app.getHttpAdapter().getInstance();
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!handlerPromise) {
    // Se a montagem falhar (ex: banco fora do ar), a próxima requisição tenta de novo.
    handlerPromise = buildHandler().catch((error) => {
      handlerPromise = undefined;
      throw error;
    });
  }
  const expressApp = await handlerPromise;
  expressApp(req, res);
}
