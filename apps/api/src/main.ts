import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { join } from 'node:path';
import { AuthController, CmsController } from './controller';
import { AuthGuard } from './auth';
import { BuilderController } from './builder-controller';
import { dataDir } from './db';
import { db, sessions } from './db';
import { hashToken } from './auth';
import { eq, and, gt } from 'drizzle-orm';
import { ensureSampleImages } from './sample-images';
import { ThemeController, PreviewController } from './theme-controller';
import { DatasetController } from './dataset-controller';
import { AIController } from './ai-controller';
import { BackupController } from './backup-controller';
import { RedirectController } from './redirect-controller';
import { ensureThemeRegistry } from './theme-store';
import { reconcilePublication } from './publication';

@Module({
  controllers: [
    AuthController,
    CmsController,
    BuilderController,
    ThemeController,
    PreviewController,
    DatasetController,
    AIController,
    BackupController,
    RedirectController,
  ],
  providers: [AuthGuard],
})
class AppModule {}
async function bootstrap() {
  const adapter = new FastifyAdapter({
    logger: {
      level: process.env.LOG_LEVEL || 'info',
      redact: ['req.headers.cookie', 'req.headers.authorization'],
    },
    bodyLimit: 6000000,
  });
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter);
  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: 10000000, files: 1 } });
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(rateLimit, { max: 500, timeWindow: '1 minute' });
  const server = adapter.getInstance();
  server.addHook('onRequest', async (req, reply) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const allowed = new Set([
        process.env.ADMIN_ORIGIN || 'http://localhost:5173',
        `http://127.0.0.1:${process.env.PORT || 4000}`,
      ]);
      if (
        req.headers['sec-fetch-site'] === 'cross-site' ||
        (req.headers.origin && !allowed.has(req.headers.origin))
      )
        return reply.status(403).send({ message: 'Request origin is not allowed' });
    }
  });
  ensureSampleImages();
  ensureThemeRegistry();
  await reconcilePublication();
  await app.register(fastifyStatic, {
    root: join(dataDir, 'media'),
    prefix: '/uploads/',
    decorateReply: false,
    setHeaders(reply) {
      reply.header('X-Content-Type-Options', 'nosniff');
      reply.header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
    },
  });
  // Uploaded originals stay private until a release explicitly includes them.
  server.addHook('onRequest', async (req, reply) => {
    if (req.url.startsWith('/uploads/')) {
      const token = req.cookies.zp_session;
      if (
        !token ||
        !db
          .select()
          .from(sessions)
          .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, Date.now())))
          .get()
      )
        return reply.status(401).send({ message: 'Sign in to view unpublished media' });
    }
  });
  const spec = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('ZeroPress API')
      .setDescription('Self-hosted, static-first content management')
      .setVersion('0.1.0')
      .addCookieAuth('zp_session')
      .build(),
  );
  SwaggerModule.setup('api/docs', app, spec);
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 4000), process.env.HOST || '127.0.0.1');
}
void bootstrap().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
