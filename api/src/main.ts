import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { UPLOAD_DIR } from './uploads/uploads.constants';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // We sit behind the Next.js proxy: trust ONE hop so req.ip (used by the rate limiter) is the real client
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.useStaticAssets(UPLOAD_DIR, { prefix: '/api/uploads/', maxAge: '7d', index: false });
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
