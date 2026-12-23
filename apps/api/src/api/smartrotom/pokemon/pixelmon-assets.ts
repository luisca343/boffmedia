import type { RequestHandler } from 'express';
import { archive } from './pixelmon-archive';

// Mounted before express.static('/smartrotom'). No generic archive/file endpoint.
export const pixelmonAssets: RequestHandler = async (req, res, next) => {
  let path: string;
  try {
    path = decodeURIComponent(req.path);
  } catch {
    res.sendStatus(400);
    return;
  }
  if (/\.jar[. ]*\/?$/i.test(path)) {
    res.sendStatus(404);
    return;
  }
  const prefix = '/packs/pixelmon/';
  if (!path.startsWith(prefix)) return next();
  const key = path.slice(prefix.length);
  if (
    !['GET', 'HEAD'].includes(req.method) ||
    !/^assets\/pixelmon\/textures\/pokemon\/[a-zA-Z0-9_./-]+\/sprite\.png$/.test(
      key,
    ) ||
    key.includes('..') ||
    !archive().has(key)
  ) {
    res.sendStatus(404);
    return;
  }
  try {
    res.set('Cache-Control', 'public, max-age=0, must-revalidate');
    res.type('png');
    if (req.method === 'HEAD') {
      res.set('Content-Length', String(archive().index[key].size)).end();
    } else {
      res.send(await archive().read(key));
    }
  } catch (error) {
    next(error);
  }
};

// ServeStaticModule exposes the whole public folder under /public. The mod sits
// there for the API to read, never for distribution.
export const denyPixelmonJar: RequestHandler = (req, res, next) => {
  let path: string;
  try {
    path = decodeURIComponent(req.path);
  } catch {
    res.sendStatus(400);
    return;
  }
  if (/pixelmon[^/\\]*\.jar[. ]*[/\\]*$/i.test(path)) {
    res.sendStatus(404);
    return;
  }
  next();
};
