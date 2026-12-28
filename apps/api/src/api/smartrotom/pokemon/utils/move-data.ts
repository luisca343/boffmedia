/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck — Pixelmon move data utility: dynamic indexing not statically typeable
import { wingullPath } from '../pixelmon-paths';
import { archive } from '../pixelmon-archive';
import * as fs from 'fs';
import * as path from 'path';
import { promises as fsPromises } from 'fs';
import { Attack } from '@/types/move';
import pino from 'pino';

const logger = pino({ name: 'util' });

export class MoveData {
  constructor() {}

  moveList = [];
  movesByName = {};
  movesByType = {};
  movesByCategory = {};

  async loadMoveData() {
    const startingTime = Date.now();
    const defaultDirDef = 'data/pixelmon/moves';
    const publicDir = wingullPath('data/pixelmon/moves');

    const folders = ['', 'zmoves', 'maxmoves', 'gmaxmoves'];
    const listMoves = async (dir: string) => {
      const entries = await Promise.all(
        folders.map(async (folder) => {
          if (dir === defaultDirDef) {
            return archive()
              .files(path.posix.join(dir, folder))
              .map((file) => path.join(folder, file));
          }
          const subdir = path.join(dir, folder);
          if (!fs.existsSync(subdir)) return [];
          return (await fsPromises.readdir(subdir)).map((file) =>
            path.join(folder, file),
          );
        }),
      );
      return entries.flat();
    };
    const fullDir = new Set([
      ...(await listMoves(defaultDirDef)),
      ...(await listMoves(publicDir)),
    ]);
    this.moveList = [];
    this.movesByName = {};
    this.movesByType = {};
    this.movesByCategory = {};

    let defaultCounter = 0;
    let terasCounter = 0;

    for (const file of fullDir) {
      if (!file || !file.includes('.json')) continue;
      const fileName = path.join(publicDir, file);
      let data: Attack;
      if (fs.existsSync(fileName)) {
        data = JSON.parse(
          await fsPromises.readFile(fileName, 'utf8'),
        ) as Attack;
        terasCounter++;
      } else {
        data = await archive().json(path.posix.join(defaultDirDef, file));
        defaultCounter++;
      }

      this.moveList.push(data);
      this.movesByName[data.attackName] = data;
      this.movesByType[data.attackType] = data;
      this.movesByCategory[data.attackCategory] = data;
    }

    logger.info(
      `Cargados ${terasCounter} movimientos de Teras y ${defaultCounter} movimientos por defecto en ${Date.now() - startingTime}ms`,
    );
  }
}
