import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(json({ limit: '15mb' }));
  app.use(urlencoded({ extended: true, limit: '15mb' }));
  app.useWebSocketAdapter(new IoAdapter(app));
  app.enableCors({ origin: process.env.CORS_ORIGIN || '*'});
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  const port = Number(process.env.PORT ?? 3000);
  // Bind all interfaces so phones on the same Wi‑Fi can reach the API via your LAN IP.
  await app.listen(port, '0.0.0.0');
}
bootstrap();
