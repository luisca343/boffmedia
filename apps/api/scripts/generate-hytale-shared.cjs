/* Generate this module's real Swagger DTOs without starting databases, Discord or schedulers. */
const path = require('node:path');
const fs = require('node:fs/promises');
const apiRoot = path.resolve(__dirname, '..');
process.chdir(apiRoot);
require('reflect-metadata');
require('ts-node').register({ project: path.join(apiRoot, 'tsconfig.json'), transpileOnly: true });
require('tsconfig-paths/register');
const { Module } = require('@nestjs/common');
const { ConfigModule } = require('@nestjs/config');
const { NestFactory } = require('@nestjs/core');
const { DocumentBuilder, SwaggerModule } = require('@nestjs/swagger');
const { generate } = require('openapi-typescript-codegen');
const { HytaleModule } = require('../src/api/boffmedia/herramientas/hytale/hytale.module');

async function main() {
  class SchemaModule {}
  Module({ imports: [ConfigModule.forRoot({ ignoreEnvFile: true, isGlobal: true }), HytaleModule] })(SchemaModule);
  const app = await NestFactory.create(SchemaModule, { logger: false });
  const temporaryRoot = path.join(apiRoot, 'var');
  await fs.mkdir(temporaryRoot, { recursive: true });
  const output = await fs.mkdtemp(path.join(temporaryRoot, 'hytale-schema-'));
  try {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('Boffmedia Hytale').setVersion('1').build());
    await generate({ input: document, output, exportModels: true, exportServices: false, exportCore: false });
    const shared = path.resolve(apiRoot, '../../packages/shared/src');
    const check = process.argv.includes('--check');
    const models = (await fs.readdir(path.join(output, 'models'))).filter((file) => /^Hytale.+\.ts$/.test(file));
    for (const file of models) {
      const raw = await fs.readFile(path.join(output, 'models', file), 'utf8');
      const generated = raw.replace(/\r\n/g, '\n').trimEnd() + '\n';
      const target = path.join(shared, 'models', file);
      if (check) {
        if (await fs.readFile(target, 'utf8').catch(() => '') !== generated) throw new Error(`Stale generated type: ${file}`);
      } else await fs.writeFile(target, generated);
    }
    const indexPath = path.join(shared, 'index.ts');
    const existing = await fs.readFile(indexPath, 'utf8');
    const generatedIndex = await fs.readFile(path.join(output, 'index.ts'), 'utf8');
    const lines = existing.split(/\r?\n/).filter((line) => !line.includes("'./models/Hytale"));
    for (const line of generatedIndex.split(/\r?\n/).filter((item) => item.startsWith('export '))) {
      const name = line.match(/models\/([^']+)/)[1];
      const position = lines.findIndex((item) => { const match = item.match(/models\/([^']+)/); return match && match[1] > name; });
      if (position >= 0) lines.splice(position, 0, line); else lines.splice(lines.length - 1, 0, line);
    }
    const index = lines.join('\n');
    if (check) { if (index !== existing) throw new Error('Generated Hytale index exports are stale'); }
    else await fs.writeFile(indexPath, index);
    console.log(`Hytale Swagger types ${check ? 'verified' : 'generated'}: ${models.length} models`);
  } finally {
    await app.close();
    const relative = path.relative(temporaryRoot, output);
    if (!relative.startsWith('..') && !path.isAbsolute(relative) && path.basename(output).startsWith('hytale-schema-')) await fs.rm(output, { recursive: true });
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
