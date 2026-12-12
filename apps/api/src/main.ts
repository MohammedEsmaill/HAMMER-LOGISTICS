import './config/field-key'; // first: makes the encryption key if the .env has none
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { UppercaseTextPipe } from './common/pipes/uppercase-text.pipe';
import { AppConfig } from './config/env.validation';
import compression from 'compression';

/** Shared by main.ts and the e2e tests so both run the same pipeline. */
export function configureApp(
  app: Awaited<ReturnType<typeof NestFactory.create>>,
  webOrigin: string,
) {
  app.setGlobalPrefix('api');
  // behind Vercel's rewrite and the host's load balancer: the client IP (rate limits,
  // audit) is the one they forward, counted from the right
  const hops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
  if (hops > 0) {
    (app as unknown as { set: (k: string, v: number) => void }).set(
      'trust proxy',
      hops,
    );
  }
  // the answers gzipped: the ports list (the world's) is large
  app.use(compression());
  app.use(cookieParser());
  app.enableCors({ origin: webOrigin, credentials: true });
  app.useGlobalPipes(
    // first: English letters in CAPITAL (emails small, passwords as typed)
    new UppercaseTextPipe(),
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService<AppConfig, true>);
  configureApp(app, config.get('WEB_ORIGIN', { infer: true }));
  await app.listen(config.get('PORT', { infer: true }));
}

if (require.main === module) {
  void bootstrap();
}
