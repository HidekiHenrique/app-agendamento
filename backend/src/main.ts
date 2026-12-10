import 'reflect-metadata';
// Precisa ser o primeiro import do app: carrega e valida o .env.
import { env } from './config/env';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Cabeçalhos HTTP de segurança (anti-clickjacking, nosniff, etc).
  app.use(helmet());

  // Atrás de proxy (Vercel), o IP real do cliente vem no X-Forwarded-For;
  // sem isso, o limite de tentativas contaria todo mundo como um IP só.
  app.set('trust proxy', 1);

  // CORS: só o endereço do frontend (CORS_ORIGINS no .env) pode chamar a
  // API pelo navegador. Sem isso, qualquer site poderia usá-la.
  app.enableCors({ origin: env.CORS_ORIGINS });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(env.PORT);
  console.log(`API rodando em http://localhost:${env.PORT}`);
}
bootstrap();
