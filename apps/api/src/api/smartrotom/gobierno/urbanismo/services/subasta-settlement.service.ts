import { HttpException, Injectable } from '@nestjs/common';
import { GobiernoSubasta } from '@/_db/schema/SmartRotomGobierno';
import { TransactionType } from '../../../starbank/enums/transaction-type.enum';
import { AuditoriaService } from '../../_shared/auditoria.service';
import { GobiernoNoticesService } from '../../_shared/gobierno-notices.service';
import { TreasuryService } from '../../_shared/treasury.service';
import { UrbanismoRepository } from '../urbanismo.repository';

/** Who closes the auction: the game server's closer is 'system', an officer is their uuid. */
export const SETTLE_SYSTEM_ACTOR = 'system';

export interface SettleContext {
  actor: string;
  /** An officer's «Cerrar ahora»: settles before the end time. The server never does. */
  early: boolean;
}

export interface SettleResult {
  status: 'closed' | 'cancelled';
  winnerUuid: string | null;
  regionId: string;
  amount: number;
  /** The game server should now make `winnerUuid` the owner of `regionId`. */
  transfer: boolean;
  /** This call found the auction already settled and only reports what was stored. */
  alreadySettled: boolean;
}

export type SettleOutcome =
  | { kind: 'missing' }
  | { kind: 'not_due'; endsAt: Date }
  | { kind: 'done'; result: SettleResult };

/** «S-0008»: how an auction is named to players, in plot history and in notices. */
export function subastaRef(id: number): string {
  return `S-${String(id).padStart(4, '0')}`;
}

function money(amount: number): string {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function plotLabel(s: Pick<GobiernoSubasta, 'town' | 'number'>): string {
  return `${s.town} #${s.number}`;
}

/** The prefix every plot-history row written by this auction starts with. */
function reasonPrefix(id: number): string {
  return `Subasta ${subastaRef(id)} · `;
}

/** Names the state that is charged: the leader after `bids` bids. A new leader is a new key. */
const chargeKey = (id: number, bids: number) => `auction:${id}:${bids}`;
const refundKey = (id: number, bids: number) => `auction-refund:${id}:${bids}`;

const subastaLink = (id: number) => `/smartrotom/gobierno/subastas?id=${id}`;

/**
 * Settles one auction: charges the leader once, closes it, hands the plot over in the register and
 * says so to the winner. Called by the game server's closer (POST subastas/:id/settle) and by an
 * officer's «Cerrar ahora y cobrar»; both run exactly this.
 *
 * Money is idempotent end to end. The charge carries the key `auction:<id>:<bids>`: the key names
 * the state that is charged (the leader after that many bids), so a repeat of the same state (a
 * crashed run, the closer firing twice, a reconcile on restart) returns the first transaction and
 * charges nothing, while a different leader after an extension is a new charge. The close is a
 * conditional UPDATE ... WHERE status = 'live' AND bidder = <charged leader> AND bids = <count read>,
 * so the player who was charged is always the recorded winner; when it loses (the auction was
 * cancelled, or a bid arrived after an extension) the charge is refunded once and the auction is
 * left as it is. Only one caller wins the close and writes the history row; everyone else gets the
 * stored result. An early close fences bidding first (UrbanismoRepository.fenceSubasta).
 */
@Injectable()
export class SubastaSettlementService {
  constructor(
    private readonly urbanismoRepository: UrbanismoRepository,
    private readonly treasuryService: TreasuryService,
    private readonly noticesService: GobiernoNoticesService,
    private readonly auditoriaService: AuditoriaService,
  ) {}

  async settle(
    id: number,
    ctx: SettleContext,
    now: Date = new Date(),
  ): Promise<SettleOutcome> {
    let subasta = await this.urbanismoRepository.findSubasta(id);
    if (!subasta) return { kind: 'missing' };
    if (subasta.status !== 'live') {
      return { kind: 'done', result: await this.stored(subasta) };
    }
    if (!ctx.early && subasta.endsAt.getTime() > now.getTime()) {
      return { kind: 'not_due', endsAt: subasta.endsAt };
    }

    // An early close freezes bidding before it reads the leader.
    if (ctx.early) {
      await this.urbanismoRepository.fenceSubasta(id, now);
      const fresh = await this.urbanismoRepository.findSubasta(id);
      if (!fresh) return { kind: 'missing' };
      subasta = fresh;
      if (subasta.status !== 'live') {
        return { kind: 'done', result: await this.stored(subasta) };
      }
    }

    const leader = subasta.bidderUuid;
    const amount = subasta.currentBid;
    const bids = subasta.bids;
    if (!leader || bids === 0 || amount <= 0) {
      return this.closeWithoutSale(subasta, ctx, false, now);
    }

    let txId: number;
    try {
      txId = await this.treasuryService.credit(
        leader,
        amount,
        TransactionType.SUBASTA,
        `Subasta ${subastaRef(id)} — parcela ${plotLabel(subasta)}`,
        chargeKey(id, bids),
      );
    } catch (error) {
      // The bank refused (not enough money, no account): nothing moved. Anything else, a dead
      // database or a timeout, is not a verdict on the leader, so it is rethrown and the auction
      // stays live for the next run.
      if (
        error instanceof HttpException &&
        [400, 404, 409].includes(error.getStatus())
      ) {
        return this.closeWithoutSale(subasta, ctx, true, now);
      }
      throw error;
    }

    const won = await this.urbanismoRepository.closeSubastaIfLive(
      id,
      txId,
      { bidderUuid: leader, bids },
      now,
    );
    if (!won) {
      const current = await this.urbanismoRepository.findSubasta(id);
      if (!current) return { kind: 'missing' };
      // Closed by another run for the very same state: that run holds this same charge (same key).
      const sameSale =
        current.status === 'closed' &&
        current.bidderUuid === leader &&
        current.bids === bids &&
        current.settledTxId === txId;
      if (!sameSale) {
        // Cancelled, outbid after an extension, or extended with no new bid: the player charged
        // is not the winner of record, so give the money back, once. The reason is the same for
        // every cause: it is part of the ledger fingerprint, so concurrent losing runs replay it.
        await this.treasuryService.debit(
          leader,
          amount,
          TransactionType.SUBASTA,
          `Devolución subasta ${subastaRef(id)}`,
          refundKey(id, bids),
        );
      }
      return this.afterLostClose(current);
    }

    await this.registerSale(subasta, leader, amount);
    await this.auditoriaService.log({
      actorUuid: ctx.actor,
      action: 'close',
      target: `subasta ${subasta.code} adjudicada (${amount} ₽)`,
      dep: 'urbanismo',
    });
    await this.noticesService.notify(leader, {
      title: 'Has ganado una subasta',
      body: `La parcela ${plotLabel(subasta)} es tuya: se han cobrado ${money(amount)} ₽ de tu cuenta (${subastaRef(id)}).`,
      link: subastaLink(id),
    });
    return {
      kind: 'done',
      result: {
        status: 'closed',
        winnerUuid: leader,
        regionId: subasta.regionId,
        amount,
        transfer: true,
        alreadySettled: false,
      },
    };
  }

  /** No bids, or a leader who cannot pay: closed with nobody charged and the plot vacant again. */
  private async closeWithoutSale(
    subasta: GobiernoSubasta,
    ctx: SettleContext,
    leaderCouldNotPay: boolean,
    now: Date,
  ): Promise<SettleOutcome> {
    const won = await this.urbanismoRepository.closeSubastaIfLive(
      subasta.id,
      null,
      { bidderUuid: subasta.bidderUuid, bids: subasta.bids },
      now,
    );
    if (!won) {
      const current = await this.urbanismoRepository.findSubasta(subasta.id);
      if (!current) return { kind: 'missing' };
      return this.afterLostClose(current);
    }

    await this.urbanismoRepository.upsertParcela({
      regionId: subasta.regionId,
      town: subasta.town,
      number: subasta.number,
      status: 'vacante',
    });
    await this.auditoriaService.log({
      actorUuid: ctx.actor,
      action: 'close',
      target: leaderCouldNotPay
        ? `subasta ${subasta.code} sin adjudicar (el líder no pudo pagar)`
        : `subasta ${subasta.code} desierta`,
      dep: 'urbanismo',
    });
    if (leaderCouldNotPay) {
      await this.noticesService.notify(subasta.bidderUuid, {
        title: 'No se te ha adjudicado la subasta',
        body: `No se ha podido cobrar tu puja de ${money(subasta.currentBid)} ₽ por la parcela ${plotLabel(subasta)} (${subastaRef(subasta.id)}): saldo insuficiente. La parcela vuelve a estar vacante.`,
        link: subastaLink(subasta.id),
      });
    }
    return {
      kind: 'done',
      result: {
        status: 'closed',
        winnerUuid: null,
        regionId: subasta.regionId,
        amount: 0,
        transfer: false,
        alreadySettled: false,
      },
    };
  }

  /** The close lost its fence: report what the auction is now (still live means it moved on). */
  private async afterLostClose(
    current: GobiernoSubasta,
  ): Promise<SettleOutcome> {
    if (current.status === 'live') {
      return { kind: 'not_due', endsAt: current.endsAt };
    }
    return { kind: 'done', result: await this.stored(current) };
  }

  private async registerSale(
    subasta: GobiernoSubasta,
    winner: string,
    amount: number,
  ): Promise<void> {
    await this.urbanismoRepository.insertHistorial({
      regionId: subasta.regionId,
      town: subasta.town,
      number: subasta.number,
      previousOwnerUuid: null,
      newOwnerUuid: winner,
      reason: `${reasonPrefix(subasta.id)}${money(amount)} ₽`,
    });
    await this.urbanismoRepository.upsertParcela({
      regionId: subasta.regionId,
      town: subasta.town,
      number: subasta.number,
      status: 'ocupada',
    });
  }

  /**
   * What an auction that is no longer live already came to. `transfer` is true only while this
   * auction's own row is still the newest in the plot's history, so a later reassignment or seizure
   * is never undone by a reconcile. A sale whose history row is missing (a run that crashed right
   * after the close) is finished here, unless something else has touched the plot since.
   */
  private async stored(subasta: GobiernoSubasta): Promise<SettleResult> {
    const base = {
      regionId: subasta.regionId,
      alreadySettled: true,
    };
    const winner = subasta.bidderUuid;
    if (
      subasta.status !== 'closed' ||
      subasta.settledTxId === null ||
      !winner
    ) {
      return {
        ...base,
        status: subasta.status === 'cancelled' ? 'cancelled' : 'closed',
        winnerUuid: null,
        amount: 0,
        transfer: false,
      };
    }

    const prefix = reasonPrefix(subasta.id);
    let latest = await this.urbanismoRepository.latestHistorial(
      subasta.regionId,
    );
    const own = await this.urbanismoRepository.historialByReasonPrefix(
      subasta.regionId,
      prefix,
    );
    if (
      own.length === 0 &&
      (!latest || latest.changedAt.getTime() <= subasta.updatedAt.getTime())
    ) {
      await this.registerSale(subasta, winner, subasta.currentBid);
      latest = await this.urbanismoRepository.latestHistorial(subasta.regionId);
    }
    const transfer =
      !!latest &&
      !!latest.reason?.startsWith(prefix) &&
      latest.newOwnerUuid === winner;
    return {
      ...base,
      status: 'closed',
      winnerUuid: winner,
      amount: subasta.currentBid,
      transfer,
    };
  }
}
