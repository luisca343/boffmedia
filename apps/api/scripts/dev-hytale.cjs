/* Isolated local Hytale API for UI development; never starts databases or Discord. */
const path = require('node:path');
process.chdir(path.resolve(__dirname, '..'));
require('reflect-metadata');
require('ts-node').register({ project: './tsconfig.json', transpileOnly: true });
require('tsconfig-paths/register');
const { Module, ValidationPipe } = require('@nestjs/common');
const { ConfigModule } = require('@nestjs/config');
const { NestFactory, Reflector } = require('@nestjs/core');
const { HytaleModule } = require('../src/api/boffmedia/herramientas/hytale/hytale.module');
const { ResponseInterceptor } = require('../src/api/_utils/interceptors/response.interceptor');
async function main() {
  class LocalModule {}
  Module({ imports: [ConfigModule.forRoot({ ignoreEnvFile: true, isGlobal: true }), HytaleModule] })(LocalModule);
  const app = await NestFactory.create(LocalModule, { logger: ['error', 'warn'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalInterceptors(new ResponseInterceptor(new Reflector()));
  app.enableCors({ origin: ['http://localhost:5273', 'http://127.0.0.1:5273', 'http://localhost:3000', 'http://127.0.0.1:3000'] });
  await app.listen(34317, '127.0.0.1');
  console.log('Local Hytale API ready on http://127.0.0.1:34317 (development only)');
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { await app.close(); process.exit(0); });
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
