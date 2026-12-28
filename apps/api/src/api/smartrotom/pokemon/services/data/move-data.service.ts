import { wingullPath } from '../../pixelmon-paths';
import { Injectable } from '@nestjs/common';
import { BaseDataService } from './base-data.service';
import { FullMove } from '../../entities/pokemon-move.entity';
import { Logger } from 'nestjs-pino';

@Injectable()
export class MoveDataService extends BaseDataService {
  constructor(private readonly logger: Logger) {
    super();
  }

  private moveList: FullMove[] = [];
  private movesByName: { [key: string]: FullMove } = {};
  private movesByType: { [key: string]: FullMove[] } = {};
  private movesByCategory: { [key: string]: FullMove[] } = {};

  async loadMoveData() {
    const startingTime = Date.now();
    const defaultDir = 'data/pixelmon/moves';
    const publicDir = wingullPath('data/pixelmon/moves');

    const folders = ['', '/zmoves', '/maxmoves', '/gmaxmoves'];
    const groups = await Promise.all(
      folders.map((part) =>
        this.readJsonFiles(defaultDir + part, publicDir + part),
      ),
    );
    const moves = Array.from(
      new Map(
        groups.flat().map((move: FullMove) => [move.attackName, move]),
      ).values(),
    );

    this.moveList = [];
    this.movesByName = {};
    this.movesByType = {};
    this.movesByCategory = {};
    moves.forEach((move: FullMove) => {
      this.moveList.push(move);
      this.movesByName[move.attackName] = move;
      if (!this.movesByType[move.attackType])
        this.movesByType[move.attackType] = [];
      this.movesByType[move.attackType].push(move);
      if (!this.movesByCategory[move.attackCategory])
        this.movesByCategory[move.attackCategory] = [];
      this.movesByCategory[move.attackCategory].push(move);
    });

    this.logger.log(
      `Loaded ${moves.length} moves in ${Date.now() - startingTime}ms`,
    );
  }

  getMovesByName() {
    return this.movesByName;
  }

  getMovesByType() {
    return this.movesByType;
  }

  getMovesByCategory() {
    return this.movesByCategory;
  }

  getAllMoves() {
    return this.moveList;
  }

  getMove(name: string): FullMove | undefined {
    return this.movesByName[name];
  }

  getMovesOfType(type: string): FullMove[] {
    return this.movesByType[type] || [];
  }

  getMovesOfCategory(category: string): FullMove[] {
    return this.movesByCategory[category] || [];
  }
}
