#!/usr/bin/env node
/**
 * Pull&Bewear garment assets (dev-time, run by hand — the OUTPUTS are not committed).
 *
 *   node scripts/pullbewear-build-assets.mjs <export>:<prefix>=<slug> ...
 *   node scripts/pullbewear-build-assets.mjs Sayori:chest=sayori-torso luffy:head=luffy-cabeza A:head=a-cabeza
 *
 * Input : public/smartrotom/armourers/model-exports/<export>.{obj,mtl,png}
 *         (Armourer's Workshop export; objects are named '<n>-<part>.<bone>-opaque')
 * <prefix> is the slot: head | chest | legs | feet. Every object whose <part> equals it is kept.
 * Output: public/smartrotom/armourers/pullbewear/<slug>.{obj,mtl,png,still.png}  (untracked volume)
 *   <slug>.obj        selected objects only, faces re-indexed, mtllib <slug>.mtl
 *   <slug>.mtl        map_Kd <slug>.png
 *   <slug>.png        the export's palette, copied unchanged
 *   <slug>.still.png  headless render on a neutral mannequin, yaw -30 degrees, transparent background
 * Exits non-zero when a prefix matches no object or the render is blank / black.
 * No dependency added: Playwright and three come from the repo's node_modules.
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'public/smartrotom/armourers/model-exports');
const OUT = path.join(root, 'public/smartrotom/armourers/pullbewear');
const SLOTS = ['head', 'chest', 'legs', 'feet'];
const SIZE = 480;
// Camera framing per slot: centre height and half-height on the 0..32 mannequin.
const FRAME = { head: [29, 8.5], chest: [18, 12], legs: [6, 8.5], feet: [4.5, 6.5] };
// The export's axes are turned 90 degrees against the mannequin (width runs on z, depth on x).
const FRONT_SIGN = 1;

const req = createRequire(path.join(root, 'apps/web/package.json'));

function fail(msg) {
  console.error(`pullbewear-build-assets: ${msg}`);
  process.exit(1);
}

function parseArgs(argv) {
  if (!argv.length) fail('usage: <export>:<prefix>=<slug> ...');
  return argv.map((a) => {
    const m = /^([\w.-]+):(head|chest|legs|feet)=([a-z0-9-]{1,48})$/.exec(a);
    if (!m) fail(`bad argument "${a}" (expected <export>:<head|chest|legs|feet>=<slug>)`);
    return { exp: m[1], slot: m[2], slug: m[3] };
  });
}

/** Keep the objects of one slot; v/vt/vn are file-global, so re-index what the kept faces use. */
function extract(objText, slot) {
  const v = [], vt = [], vn = [];
  const objects = [];
  let cur = null;
  for (const line of objText.split(/\r?\n/)) {
    if (line.startsWith('o ')) {
      const m = /^o \d+-([a-zA-Z]+)\./.exec(line);
      cur = { name: line.slice(2), part: m ? m[1] : '', faces: [] };
      objects.push(cur);
    } else if (line.startsWith('v ')) v.push(line);
    else if (line.startsWith('vt ')) vt.push(line);
    else if (line.startsWith('vn ')) vn.push(line);
    else if (line.startsWith('f ') && cur) cur.faces.push(line.slice(2).trim().split(/\s+/));
  }
  const kept = objects.filter((o) => o.part === slot);
  if (!kept.length) return null;
  const maps = [new Map(), new Map(), new Map()];
  const lists = [[], [], []];
  const src = [v, vt, vn];
  const remap = (kind, idx) => {
    const i = Number(idx);
    if (!maps[kind].has(i)) {
      maps[kind].set(i, maps[kind].size + 1);
      lists[kind].push(src[kind][i - 1]);
    }
    return maps[kind].get(i);
  };
  const blocks = kept.map((o) => ({
    name: o.name,
    faces: o.faces.map(
      (f) =>
        'f ' +
        f
          .map((tok) => {
            const p = tok.split('/');
            return p.map((x, k) => (x === '' ? '' : remap(k, x))).join('/');
          })
          .join(' '),
    ),
  }));
  return { blocks, lists, names: kept.map((o) => o.name) };
}

function writeObj(file, slug, ex) {
  const lines = ['# Pull&Bewear garment, selected objects of an Armourer\'s Workshop export', `mtllib ${slug}.mtl`];
  // one shared vertex pool, faces per object
  lines.push(...ex.lists[0], ...ex.lists[1], ...ex.lists[2]);
  for (const b of ex.blocks) lines.push(`o ${b.name}`, 'usemtl basetexture', 's 1', ...b.faces);
  fs.writeFileSync(file, lines.join('\n') + '\n');
}

const HTML = `<!doctype html><meta charset=utf-8><body style="margin:0;background:transparent">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
window.renderStill = async (cfg) => {
  const { size, slot, frame, sign, yaw } = cfg;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size, size); renderer.setClearColor(0x000000, 0);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9a95, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-20, 40, 50); scene.add(sun);
  const tex = await new THREE.TextureLoader().loadAsync('/garment.png');
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = true;
  const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  const obj = new OBJLoader().parse(await (await fetch('/garment.obj')).text());
  obj.traverse((o) => { if (o.isMesh) o.material = mat; });
  // export axes -> mannequin axes: (x, y, z) -> (X = sign*z, Y = y + 24, Z = -sign*x), a pure rotation.
  const garment = new THREE.Group(); garment.add(obj);
  obj.matrixAutoUpdate = false;
  obj.matrix.set(0, 0, sign, 0,  0, 1, 0, 24,  -sign, 0, 0, 0,  0, 0, 0, 1);
  const man = new THREE.Group();
  const bmat = new THREE.MeshLambertMaterial({ color: 0xcfcfca });
  const smat = new THREE.MeshLambertMaterial({ color: 0xa9a9a4 });
  const box = (x, y, z, w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x + w / 2, y + h / 2, z + d / 2); man.add(b); };
  // Minecraft proportions pulled in 0.3 so the skin layers stand proud of the mannequin.
  box(-3.7, 24.3, -3.7, 7.4, 7.4, 7.4, bmat);
  box(-3.7, 12.3, -1.7, 7.4, 11.4, 3.4, bmat);
  box(-7.7, 12.3, -1.7, 3.4, 11.4, 3.4, smat); box(4.3, 12.3, -1.7, 3.4, 11.4, 3.4, smat);
  box(-3.7, 0.3, -1.7, 3.4, 11.4, 3.4, smat); box(0.3, 0.3, -1.7, 3.4, 11.4, 3.4, smat);
  const world = new THREE.Group(); world.add(man); world.add(garment);
  world.rotation.y = THREE.MathUtils.degToRad(yaw);
  scene.add(world);
  const [cy, half] = frame;
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 400);
  cam.position.set(0, cy, 120); cam.lookAt(0, cy, 0);
  const alphaAndLum = (c) => {
    const w = c.width, h = c.height, t = document.createElement('canvas'); t.width = w; t.height = h;
    const g = t.getContext('2d'); g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, w, h).data; let n = 0, lum = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; lum += (d[i] + d[i + 1] + d[i + 2]) / 3; }
    return { n, lum: n ? lum / n : 0 };
  };
  man.visible = false; renderer.render(scene, cam);
  const only = alphaAndLum(renderer.domElement);
  man.visible = true; renderer.render(scene, cam);
  return { garmentPixels: only.n, garmentLum: only.lum, png: renderer.domElement.toDataURL('image/png') };
};
window.ready = true;
</script>`;

function serve(files) {
  return new Promise((resolve) => {
    const s = http.createServer((rq, rs) => {
      const url = rq.url.split('?')[0];
      let f = files[url];
      if (!f && url.startsWith('/three/')) {
        const p = path.join(threeDir, url.slice(7));
        if (p.startsWith(threeDir) && fs.existsSync(p)) f = { file: p };
      }
      if (!f) { rs.writeHead(404); return rs.end(); }
      const ext = path.extname(f.file || '');
      const type = f.type || (ext === '.js' ? 'text/javascript' : ext === '.png' ? 'image/png' : 'text/plain');
      rs.writeHead(200, { 'content-type': type });
      rs.end(f.body ?? fs.readFileSync(f.file));
    });
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
}

// three's package "exports" hides package.json; resolve the entry and walk up to the package dir.
let threeDir = path.dirname(path.dirname(req.resolve('three')));
const { chromium } = req('playwright');

const jobs = parseArgs(process.argv.slice(2));
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let bad = 0;
try {
  for (const { exp, slot, slug } of jobs) {
    const base = path.join(SRC, exp);
    for (const ext of ['obj', 'mtl', 'png']) if (!fs.existsSync(`${base}.${ext}`)) fail(`missing ${base}.${ext}`);
    const ex = extract(fs.readFileSync(`${base}.obj`, 'utf8'), slot);
    if (!ex) fail(`${exp}: no object matches "${slot}"`);
    writeObj(path.join(OUT, `${slug}.obj`), slug, ex);
    fs.writeFileSync(
      path.join(OUT, `${slug}.mtl`),
      fs.readFileSync(`${base}.mtl`, 'utf8').replace(/^map_Kd .*$/m, `map_Kd ${slug}.png`),
    );
    fs.copyFileSync(`${base}.png`, path.join(OUT, `${slug}.png`));

    const server = await serve({
      '/': { body: HTML, type: 'text/html' },
      '/garment.obj': { file: path.join(OUT, `${slug}.obj`) },
      '/garment.png': { file: path.join(OUT, `${slug}.png`) },
    });
    const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
    page.on('pageerror', (e) => console.error('page error:', e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction('window.ready === true');
    const r = await page.evaluate((cfg) => window.renderStill(cfg), {
      size: SIZE, slot, frame: FRAME[slot], sign: FRONT_SIGN, yaw: -30,
    });
    await page.close();
    server.close();
    if (r.garmentPixels < 400 || r.garmentLum < 12) {
      console.error(`${slug}: render blank or black (garment pixels ${r.garmentPixels}, luminance ${r.garmentLum.toFixed(1)})`);
      bad++;
      continue;
    }
    fs.writeFileSync(path.join(OUT, `${slug}.still.png`), Buffer.from(r.png.split(',')[1], 'base64'));
    console.log(`${slug}: ${ex.names.join(', ')} -> ${r.garmentPixels} garment px, lum ${r.garmentLum.toFixed(0)}`);
  }
} finally {
  await browser.close();
}
process.exit(bad ? 1 : 0);
