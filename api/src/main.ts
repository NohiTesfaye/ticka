import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableCors({ origin: process.env.WEB_URL ?? 'http://localhost:3000', credentials: true });

  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Tikka API').setVersion('1.0').addCookieAuth('access_token').build(),
  );
  SwaggerModule.setup('api/docs', app, doc);

  await app.listen(process.env.API_PORT ?? 3001);
}
bootstrap();
