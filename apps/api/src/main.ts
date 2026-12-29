// A side-effect import, not `dotenv.config()` between imports: SWC (the dev
// compiler) hoists every import above any statement, so `./config/env` would
// validate process.env before .env was ever read. tsc happens to keep source
// order; this form is correct under both.
import 'dotenv/config';
import {
  denyPixelmonJar,
  pixelmonAssets,
} from './api/smartrotom/pokemon/pixelmon-assets';

import { env } from './config/env';
import { allowedOrigins } from './config/cors-origins';
import * as express from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import { apiReference } from '@scalar/nestjs-api-reference';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { initSentry } from './common/observability/sentry';
import { ApiResponseEntity } from './common/entities/api-response.entity';
import { Logger } from 'nestjs-pino';
import { publicPath, uploadsPath } from '@/config/paths';
import { installProcessGuards } from './common/process-guards';
import { markBoot, reportBoot } from './common/boot-report';

async function bootstrap() {
  // Every top-level import above has run by now: this is module-load time.
  markBoot('modules');
  // Before the guards, so a throw inside them is still reported, and before
  // NestFactory, so a failure to build the module graph is too.
  initSentry();
  installProcessGuards();

  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    // Keeps the exact bytes of the request body available as `req.rawBody`.
    // Required by the Resend webhook (A14): an HMAC signature is computed over
    // what the sender transmitted, and re-serialising the PARSED body with
    // JSON.stringify does not reproduce those bytes — key escaping, number
    // formatting and whitespace all differ — so verification would fail on
    // every real delivery while passing any test that signs the same
    // re-serialisation.
    rawBody: true,
  });
  app.useLogger(app.get(Logger));
  // Dependency graph instantiated. Lifecycle hooks have NOT run yet: Nest runs
  // them inside listen(), which the last phase measures.
  markBoot('create');

  const isProduction = env.NODE_ENV === 'production';

  // CSP is off only where the Swagger/Scalar reference UIs exist, which is
  // strictly below production (they mount inside the same NODE_ENV check
  // below) — their inline assets are the whole reason it was ever disabled.
  // In production this origin serves JSON and static files and no HTML that
  // needs a relaxed policy, so helmet's default applies. Cross-origin resource
  // policy stays relaxed in both: the web app loads this API's static assets
  // from another origin.
  app.use(
    helmet({
      contentSecurityPolicy: isProduction ? undefined : false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Add global validation pipe for better type generation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // The allowlist lives in config/cors-origins so the websocket gateways can
  // apply the SAME list. They previously declared `cors: true`, a wildcard that
  // bypasses this call entirely — socket.io handles its own CORS.
  app.enableCors({ origin: allowedOrigins(isProduction) });
  // JSON body cap. File uploads go through multer/FileInterceptor (multipart),
  // not express.json, so this only bounds JSON payloads — 5mb is very generous
  // for those while cutting the DoS surface from the previous 50mb. Bump a
  // specific route with its own body-parser middleware if it ever needs more.
  app.use(express.json({ limit: '5mb' }));

  const configService = app.get(ConfigService);
  app.useGlobalFilters(new GlobalExceptionFilter(app.get(Logger)));

  // Static assets are served only under the prefixes external consumers rely on
  // (DB-stored URLs, Minecraft clients, the external blog) — not the whole folder
  // at the root, so an API route never pays a filesystem probe per request.
  // Sprites, packs and JCEF are content-addressed or append-only. Uploads
  // written at runtime use the local uploads volume and a short TTL.
  const staticOpts = (
    maxAge: string,
  ): Parameters<typeof express.static>[1] => ({
    index: false,
    maxAge,
  });
  app.use(
    '/uploads',
    express.static(uploadsPath(), {
      ...staticOpts('5m'),
      dotfiles: 'deny',
    }),
  );
  app.use(
    '/jcef',
    express.static(publicPath('jcef'), {
      ...staticOpts('365d'),
      immutable: true,
    }),
  );
  app.use('/blog', express.static(publicPath('blog'), staticOpts('1h')));
  app.use('/public', denyPixelmonJar);
  app.use('/smartrotom', pixelmonAssets);
  app.use(
    '/smartrotom',
    express.static(publicPath('smartrotom'), {
      ...staticOpts('1h'),
      setHeaders: (res, filePath) => {
        if (
          /[/\\]smartrotom[/\\]packs[/\\](resourcepack[/\\]|sprite-manifest\.json$)/.test(
            filePath,
          )
        ) {
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        } else if (/[/\\]smartrotom[/\\](img|packs)[/\\]/.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );

  const port = configService.get<number>('PORT') ?? 34301;

  if (!isProduction) {
    const config = new DocumentBuilder()
      .setTitle('Ficus Labs API')
      .setDescription(
        'Comprehensive API for Ficus Labs services including SmartRotom and BoffMedia tools',
      )
      .setVersion('1.0.0')
      .setContact('Ficus Labs', 'https://ficuslab.es', 'contact@ficuslab.es')
      .addServer('https://api.ficuslab.es', 'Development server')
      .addServer('https://api.boffmedia.es', 'Production server')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter JWT token for authentication',
        },
        'JWT',
      )
      .build();

    // Swagger caches the first result, so API restarts only scan routes when docs are requested.
    const documentFactory = () => {
      const document = SwaggerModule.createDocument(app, config, {
        deepScanRoutes: true,
        operationIdFactory: (controllerKey: string, methodKey: string) => {
          return `${controllerKey.replace('Controller', '')}${methodKey.charAt(0).toUpperCase() + methodKey.slice(1)}`;
        },
        extraModels: [ApiResponseEntity],
      });

      if (document.tags && document.tags.length > 0) {
        document.tags.sort((a, b) => a.name.localeCompare(b.name));
      } else {
        // Extract tags from paths if they're not in the document.tags array
        const tagsSet = new Set<string>();

        Object.values(document.paths).forEach((pathItem: any) => {
          Object.values(pathItem).forEach((operation: any) => {
            if (operation.tags && Array.isArray(operation.tags)) {
              operation.tags.forEach((tag: string) => tagsSet.add(tag));
            }
          });
        });

        document.tags = Array.from(tagsSet)
          .sort((a, b) => a.localeCompare(b))
          .map((tag) => ({ name: tag }));
      }
      return document;
    };

    SwaggerModule.setup('api', app, documentFactory, {
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        tryItOutEnabled: true,
      },
      customSiteTitle: 'Ficus Labs API Documentation',
    });

    // Set up the Scalar API reference
    app.use(
      '/reference',
      apiReference({
        url: '/api-json',
        hideTestRequestButton: false,
      }),
    );
  }

  // Registers the SIGTERM/SIGINT listeners that run Nest's shutdown hooks, so
  // in-flight requests finish and the DB pool drains before the process leaves.
  // This is load-bearing rather than a nicety: in the container Node is PID 1,
  // and the kernel applies no default action to a signal PID 1 has no handler
  // for — so without this `docker stop` is a 10s wait followed by SIGKILL
  // (exit 137), never a shutdown.
  //
  // Disjoint from installProcessGuards() above, which listens only for
  // 'uncaughtException' and 'unhandledRejection'; its process.exit(1) on a
  // fatal defect deliberately bypasses this path, because draining from an
  // unknown state is not safer than dying.
  app.enableShutdownHooks();
  // Middleware, static mounts and (outside production) the OpenAPI document.
  markBoot('setup');

  // Local tunnel stalls can exceed Node's default five-second idle window.
  // Leave production and active request deadlines unchanged.
  if (
    env.NODE_ENV === 'development' &&
    process.env.DB_NAME === 'bofftest' &&
    process.env.DEV_API_DIR
  ) {
    app.getHttpServer().keepAliveTimeout = 30_000;
  }
  await app.listen(port);
  reportBoot(app, app.get(Logger), port);
}

bootstrap();
