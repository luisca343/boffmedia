// Loopback-only test host for the real desktop catalog until the API is deployed.
// Run from apps/api. Only a random session secret is passed to the desktop.
const { spawn } = require('node:child_process')
const { randomBytes } = require('node:crypto')
const { resolve } = require('node:path')
const childEnv = { ...process.env }
delete childEnv.CURSEFORGE_API_KEY
process.loadEnvFile('.env')
require('ts-node/register/transpile-only')
require('tsconfig-paths/register')
const { Test } = require('@nestjs/testing')
const { HttpModule } = require('@nestjs/axios')
const { ValidationPipe } = require('@nestjs/common')
const { ThrottlerModule } = require('@nestjs/throttler')
const { UploadsRepository } = require('../src/api/_repositories/boffmedia/uploads.repository')
const { DesktopCatalogController } = require('../src/api/packs/desktop-catalog.controller')
const { DesktopAuthGuard } = require('../src/api/packs/guards/desktop-auth.guard')
const { PacksCatalogService } = require('../src/api/packs/packs-catalog.service')
const { PacksDownloadsService } = require('../src/api/packs/packs-downloads.service')

async function run() {
  const token = randomBytes(32).toString('hex')
  const moduleRef = await Test.createTestingModule({
    imports: [HttpModule, ThrottlerModule.forRoot([{ttl:60000,limit:120}])],
    controllers: [DesktopCatalogController],
    providers: [PacksCatalogService, PacksDownloadsService, { provide: UploadsRepository, useValue: {} }],
  }).overrideGuard(DesktopAuthGuard).useValue({
    canActivate(ctx) {
      return ctx.switchToHttp().getRequest().headers.authorization === 'Bearer ' + token
    },
  }).compile()
  const app = moduleRef.createNestApplication()
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
  await app.listen(0, '127.0.0.1')
  const port = app.getHttpServer().address().port
  if (process.argv.includes('--check')) {
    const url = 'http://127.0.0.1:' + port + '/packs/launcher/catalog/curseforge/fingerprints'
    try {
      for (const [headers, expected] of [[{}, 403], [{authorization: 'Bearer ' + token}, 400]]) {
        const res = await fetch(url, { method: 'POST', headers: {...headers,'content-type':'application/json'}, body: '{"fingerprints":[]}' })
        if (res.status !== expected) throw Error('Unexpected catalog status ' + res.status)
      }
      console.log('Catalog guard and validation OK')
    } finally { await app.close() }
    return
  }
  const exe = resolve('../desktop/src-tauri/target/release/boffmedia-app.exe')
  const child = spawn(exe, [], {
    env: { ...childEnv, BOFF_CF_DEV_PORT: String(port), BOFF_CF_DEV_TOKEN: token },
    windowsHide: true, stdio: 'inherit',
  })
  child.once('error', () => { console.error('Desktop build unavailable'); app.close() })
  child.once('exit', () => app.close())
}
run().catch(e => { console.error(e.message); process.exitCode = 1 })
