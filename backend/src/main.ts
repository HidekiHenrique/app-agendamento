import 'reflect-metadata';
// Precisa ser o primeiro import do app: carrega e valida o .env.
import { env } from './config/env';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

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
