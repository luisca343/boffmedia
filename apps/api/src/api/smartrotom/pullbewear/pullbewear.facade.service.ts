import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { PULLBEWEAR_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { NotificationsService } from '../notifications/notifications.service';
import { StarbankHouseAccountService } from '../starbank/services/starbank-house-account.service';
import {
  collectionById,
  garmentById,
  daysLeft,
  PB_COLLECTIONS,
  PB_GARMENTS,
  PB_SETS,
  quoteScope,
  saleState,
  setShares,
} from './catalogue';
import { CheckoutDto, QuoteDto } from './dto/pullbewear.dto';
import {
  PbCatalogue,
  PbQuote,
  PbSavedItem,
  PbTicket,
  PbWardrobeItem,
} from './entities/pullbewear.entity';
import type { IPullbewearRepository } from './repositories/interfaces/pullbewear.repository.interface';
import { BasketService, loadGiftContext } from './services/basket.service';
import { CheckoutService } from './services/checkout.service';

const GIFT_LINK = '/smartrotom/pullbewear/recogida';

/** Wires the catalogue, the basket pricing, the checkout and the reads. No logic of its own. */
@Injectable()
export class PullbewearFacadeService {
  constructor(
    @Inject(PULLBEWEAR_REPOSITORY_TOKEN)
    private readonly repository: IPullbewearRepository,
    private readonly basket: BasketService,
    private readonly checkoutService: CheckoutService,
    private readonly houseAccounts: StarbankHouseAccountService,
    private readonly notifications: NotificationsService,
    private readonly logger: Logger,
  ) {}

  /** The public shape: no skin id, no carrier item. */
  getCatalogue(now: Date = new Date()): PbCatalogue {
    return {
      collections: PB_COLLECTIONS.map((c) => ({
        id: c.id,
        name: c.name,
        accent: c.accent,
        saleState: saleState(c, now),
        daysLeft: daysLeft(c, now),
        saleEnd: c.saleEnd ?? null,
      })),
      garments: PB_GARMENTS.filter((g) => collectionById(g.collectionId)).map(
        (g) => ({
          id: g.id,
          collectionId: g.collectionId,
          slot: g.slot,
          name: g.name,
          ref: g.ref,
          description: g.description,
          price: g.price,
          asset: g.asset,
        }),
      ),
      sets: PB_SETS.filter((set) => collectionById(set.collectionId)).map(
        (set) => {
          const shares = setShares(set);
          return {
            id: set.id,
            collectionId: set.collectionId,
            name: set.name,
            ref: set.ref,
            price: set.price,
            items: set.items.map((garmentId) => ({
              garmentId,
              share: shares[garmentId],
            })),
          };
        },
      ),
    };
  }

  async getWardrobe(uuid: string): Promise<PbWardrobeItem[]> {
    const rows = await this.repository.findWardrobe(uuid);
    return rows.map((r) => ({
      garmentId: r.garmentId,
      origin: r.origin,
      createdAt: r.createdAt.toISOString(),
      pricePaid: r.pricePaid,
      inventoryId: r.inventoryId,
      state:
        r.amount !== null && (r.used ?? 0) < r.amount ? 'pending' : 'delivered',
      deliveredAt: r.deliveredAt ? r.deliveredAt.toISOString() : null,
      giverName: r.origin === 'regalo' ? r.giverName : null,
      note: r.origin === 'regalo' ? r.note : null,
    }));
  }

  async getSaved(uuid: string): Promise<PbSavedItem[]> {
    const rows = await this.repository.listSaved(uuid);
    return rows.map((r) => ({
      garmentId: r.garmentId,
      savedAt: r.createdAt.toISOString(),
    }));
  }

  /**
   * Idempotent. Any garment of the catalogue can be saved, an ended collection's too: Guardados
   * says it no longer sells. Only an id the catalogue does not know is refused.
   */
  async save(uuid: string, garmentId: string): Promise<void> {
    const garment = garmentById(garmentId);
    if (!garment || !collectionById(garment.collectionId)) {
      throw new NotFoundException();
    }
    await this.repository.save(uuid, garmentId);
  }

  /** Idempotent: removing an unknown or unsaved garment changes nothing. */
  async unsave(uuid: string, garmentId: string): Promise<void> {
    await this.repository.unsave(uuid, garmentId);
  }

  async quote(
    uuid: string,
    lines: QuoteDto['lines'],
    now: Date = new Date(),
  ): Promise<PbQuote> {
    const owned = await this.repository.ownedAmong(
      quoteScope(lines.filter((l) => !l.giftTo).map((l) => l.garmentId)).map(
        (garmentId) => ({ uuid, garmentId }),
      ),
    );
    const gifts = await loadGiftContext(this.repository, uuid, lines);
    const quote = this.basket.quote(
      lines,
      owned.map((o) => o.garmentId),
      now,
      gifts,
    );
    return {
      lines: quote.lines.map((l) => ({
        garmentId: l.garmentId,
        ...(l.giftTo ? { giftTo: l.giftTo } : {}),
        status: l.status,
        price: l.price,
        listPrice: l.listPrice,
      })),
      total: quote.total,
      sets: quote.sets,
      balance: await this.houseAccounts.playerMainBalance(uuid),
    };
  }

  async checkout(uuid: string, dto: CheckoutDto): Promise<PbTicket> {
    const ticket = await this.checkoutService.checkout(uuid, dto);
    if (!ticket.replayed) await this.notifyRecipients(uuid, ticket);
    return ticket;
  }

  /**
   * One notification per recipient, after the commit. Best effort, like StarBank's: a failure
   * only logs and never fails a purchase that already went through.
   */
  private async notifyRecipients(
    giver: string,
    ticket: PbTicket,
  ): Promise<void> {
    try {
      const byRecipient = new Map<string, string[]>();
      for (const l of ticket.lines) {
        if (!l.giftTo) continue;
        byRecipient.set(l.giftTo, [
          ...(byRecipient.get(l.giftTo) ?? []),
          l.name,
        ]);
      }
      if (byRecipient.size === 0) return;
      const names = await this.repository.usernamesOf([giver]);
      const from = names.get(giver) ?? 'Alguien';
      for (const [userUuid, garments] of byRecipient) {
        try {
          await this.notifications.createNotification({
            userUuid,
            type: 'pullbewear.gift',
            title: `${from} te ha regalado ropa`,
            body:
              garments.length === 1
                ? `${garments[0]} te espera en Recogida.`
                : `${garments.length} prendas te esperan en Recogida.`,
            link: GIFT_LINK,
          });
        } catch (error: any) {
          this.logger.error(
            `Pull&Bewear gift notification to ${userUuid} failed: ${error?.message}`,
          );
        }
      }
    } catch (error: any) {
      this.logger.error(
        `Pull&Bewear gift notifications failed: ${error?.message}`,
      );
    }
  }
}
