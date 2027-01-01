import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { BIDKEA_ORDERS_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import type { IBidkeaOrdersRepository } from '../bidkea/repositories/interfaces/orders.repository.interface';
import { CajaRepository, ClaimedRow } from './repositories/caja.repository';
import {
  ClaimCajaResponse,
  ConfirmCajaResponse,
  ObjetoMC,
  ReserveCajaResponse,
} from './entities/objeto-mc.entity';
import { CajaSource } from './dto/claim-caja.dto';

const SKIN_PREFIX = 'skin:';

@Injectable()
export class CajaService {
  constructor(
    private readonly cajaRepository: CajaRepository,
    // Only the label join: a numbered Bidkea piece is handed over with its «n.º 07 de 40» name.
    @Inject(BIDKEA_ORDERS_REPOSITORY_TOKEN)
    private readonly bidkeaOrders: Pick<
      IBidkeaOrdersRepository,
      'editionNames'
    >,
  ) {}

  /**
   * One-shot claim: spends and returns in one step, so the caller must deliver what it
   * gets or the reward is lost. Prefer `reserve` + `confirm` when delivery can drop.
   */
  async claim(
    uuid: string,
    source: CajaSource,
    ids?: number[],
  ): Promise<ClaimCajaResponse> {
    if (source === 'misiones') throw new BadRequestException();
    const rows =
      ids && ids.length > 0
        ? await this.cajaRepository.spendByIds(uuid, ids)
        : await this.cajaRepository.spend(uuid, source);

    return this.toGrant(rows, await this.namesFor(rows));
  }

  /**
   * Phase one: soft-locks what the player is owed and returns the grant plus a
   * `reservationId` without spending it. The deliverer then calls `confirm`; if it
   * never does, the reservation expires and the rows free up. Null id when nothing was owed.
   * Skinned rows come at most SKIN_UNITS_PER_CLAIM units at a time, oldest first (review W-D1):
   * the rest stays owed, and the next claim delivers it.
   */
  async reserve(
    uuid: string,
    source: CajaSource,
    ids?: number[],
    missionParcelVersion?: number,
  ): Promise<ReserveCajaResponse> {
    if (
      source === 'misiones' &&
      (missionParcelVersion !== 1 ||
        !ids ||
        ids.length !== 1 ||
        !Number.isSafeInteger(ids[0]) ||
        ids[0] <= 0)
    )
      throw new BadRequestException();
    const { reservationId, rows } =
      ids && ids.length > 0
        ? await this.cajaRepository.reserveByIds(uuid, ids, source)
        : await this.cajaRepository.reserve(uuid, source);

    if (source === 'misiones' && rows.length) {
      const row = rows[0];
      if (
        !reservationId ||
        rows.length !== 1 ||
        row.id !== ids?.[0] ||
        row.itemType !== 'item' ||
        !row.itemData ||
        !/^[0-9a-f]{64}$/.test(row.itemData) ||
        !Number.isInteger(row.granted) ||
        row.granted < 1 ||
        row.granted > 64
      )
        throw new BadRequestException();
      return {
        reservationId,
        parcelKey: row.itemData,
        ...this.toGrant(rows, new Map()),
      };
    }
    return {
      reservationId,
      ...this.toGrant(rows, await this.namesFor(rows)),
    };
  }

  /** Phase two: finalize a delivered reservation. Idempotent — a replay or expired reservation reports `confirmed: 0`. */
  async confirm(
    uuid: string,
    reservationId: string,
  ): Promise<ConfirmCajaResponse> {
    const confirmed = await this.cajaRepository.confirm(uuid, reservationId);
    return { confirmed };
  }

  /** Display names for skinned rows that are numbered editions (empty when none is). */
  private async namesFor(rows: ClaimedRow[]): Promise<Map<number, string>> {
    const skinned = rows
      .filter((r) => r.itemType.startsWith(SKIN_PREFIX))
      .map((r) => r.id);
    return skinned.length > 0
      ? this.bidkeaOrders.editionNames(skinned)
      : new Map();
  }

  /**
   * A row is a skinned item when `itemType` is `skin:<aw type>`: `itemId` stays the carrier item,
   * `itemData` is the skin id, and `name` is set only for a numbered edition. Every other row keeps
   * the bare `{ id, cantidad }` shape, byte-identical.
   */
  private toObjeto(r: ClaimedRow, names: Map<number, string>): ObjetoMC {
    const objeto: ObjetoMC = { id: r.itemId, cantidad: r.granted };
    if (r.itemType.startsWith(SKIN_PREFIX)) {
      const id = r.itemData?.trim() ?? '';
      const type = r.itemType.slice(SKIN_PREFIX.length).trim();
      // Never hand over a blank carrier (review W5): a skin row without its id or type fails the
      // whole grant. Through reserve nothing is spent and the reservation just expires; the
      // one-shot claim spends first, which is why skinned sources deliver through reserve.
      if (!id || !type) {
        throw new Error(
          `Caja row ${r.id} is a skin with no ${id ? 'type' : 'id'}; refusing a blank delivery`,
        );
      }
      objeto.skin = { id, type };
      const name = names.get(r.id);
      if (name) objeto.name = name;
    }
    return objeto;
  }

  /** Splits rows into the two delivery channels: items → `objetos` (chested), Pokémon → `pokemon` (party). Both empty = nothing owed. */
  private toGrant(
    rows: ClaimedRow[],
    names: Map<number, string>,
  ): ClaimCajaResponse {
    return {
      objetos: rows
        .filter((r) => r.itemType !== 'pokemon')
        .map((r) => this.toObjeto(r, names)),
      pokemon: rows
        .filter((r) => r.itemType === 'pokemon')
        .map((r) => ({ spec: r.itemData || r.itemId, cantidad: r.granted })),
    };
  }
}
