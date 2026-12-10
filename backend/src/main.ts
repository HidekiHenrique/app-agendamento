// Servidor que fica ligado: uso local e no Docker.
// Na Vercel o ponto de entrada é o serverless.ts.
import { createApp } from './app.factory';
import { env } from './config/env';

async function bootstrap() {
  const app = await createApp();
  await app.listen(env.PORT);
  console.log(`API rodando em http://localhost:${env.PORT}`);
}
bootstrap();
