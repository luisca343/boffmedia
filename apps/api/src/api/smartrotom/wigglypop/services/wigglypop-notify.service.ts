import { Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { NotificationsService } from '../../notifications/notifications.service';

// Every Wigglypop notification funnels through here. `type` on rotom_notifications is a free
// varchar, so the `wigglypop.*` namespace needs no migration.
//
// Notifying is never allowed to break the thing it is reporting on: a failed notification must
// not roll back a settled sale. Every send is therefore best-effort and swallowed with a log.
@Injectable()
export class WigglypopNotifyService {
  constructor(
    private readonly logger: Logger,
    private readonly notifications: NotificationsService,
  ) {}

  private async send(
    userUuid: string,
    type: string,
    title: string,
    body: string,
    link?: string,
  ): Promise<void> {
    try {
      await this.notifications.createNotification({
        userUuid,
        type,
        title,
        body,
        link,
      });
    } catch (error: any) {
      this.logger.error(
        `Wigglypop notification ${type} to ${userUuid} failed: ${error?.message}`,
      );
    }
  }

  // Deep links the web actually serves (D16): the panel for a listing, the deal for an order.
  private listingLink(listingId: number): string {
    return `/smartrotom/wigglypop?anuncio=${listingId}`;
  }

  private orderLink(orderId: number): string {
    return `/smartrotom/wigglypop/tratos?trato=${orderId}`;
  }

  // Deal refs (D16): offers are `of<id>`, a player's bids on one auction are `b<listingId>`.
  private offerLink(offerId: number): string {
    return `/smartrotom/wigglypop/tratos?trato=of${offerId}`;
  }

  private bidLink(listingId: number): string {
    return `/smartrotom/wigglypop/tratos?trato=b${listingId}`;
  }

  async outbid(
    userUuid: string,
    listingId: number,
    title: string,
    amount: number,
  ): Promise<void> {
    await this.send(
      userUuid,
      'wigglypop.outbid',
      'Te han superado la puja',
      `Alguien ha pujado ${amount} por "${title}".`,
      this.bidLink(listingId),
    );
  }

  async offerReceived(
    sellerUuid: string,
    offerId: number,
    title: string,
    amount: number,
  ): Promise<void> {
    await this.send(
      sellerUuid,
      'wigglypop.offer.received',
      'Nueva oferta',
      `Han ofrecido ${amount} por "${title}".`,
      this.offerLink(offerId),
    );
  }

  /** The offer became an order; the buyer lands on that order's deal. */
  async offerAccepted(
    buyerUuid: string,
    orderId: number,
    title: string,
    amount: number,
  ): Promise<void> {
    await this.send(
      buyerUuid,
      'wigglypop.offer.accepted',
      'Oferta aceptada',
      `Tu oferta de ${amount} por "${title}" ha sido aceptada.`,
      this.orderLink(orderId),
    );
  }

  async offerRejected(
    buyerUuid: string,
    offerId: number,
    title: string,
  ): Promise<void> {
    await this.send(
      buyerUuid,
      'wigglypop.offer.rejected',
      'Oferta rechazada',
      `Tu oferta por "${title}" ha sido rechazada.`,
      this.offerLink(offerId),
    );
  }

  /** The seller answered an offer with a different price. */
  async offerCountered(
    buyerUuid: string,
    offerId: number,
    title: string,
    amount: number,
  ): Promise<void> {
    await this.send(
      buyerUuid,
      'wigglypop.offer.countered',
      'Contraoferta recibida',
      `El vendedor te propone ${amount} por "${title}".`,
      this.offerLink(offerId),
    );
  }

  async tradeReceived(
    sellerUuid: string,
    listingId: number,
    title: string,
  ): Promise<void> {
    await this.send(
      sellerUuid,
      'wigglypop.trade.received',
      'Nueva propuesta de intercambio',
      `Te proponen un intercambio por "${title}".`,
      this.listingLink(listingId),
    );
  }

  async tradeAccepted(
    proposerUuid: string,
    listingId: number,
    title: string,
  ): Promise<void> {
    await this.send(
      proposerUuid,
      'wigglypop.trade.accepted',
      'Intercambio aceptado',
      `Tu propuesta por "${title}" ha sido aceptada.`,
      this.listingLink(listingId),
    );
  }

  async tradeRejected(
    proposerUuid: string,
    listingId: number,
    title: string,
  ): Promise<void> {
    await this.send(
      proposerUuid,
      'wigglypop.trade.rejected',
      'Intercambio rechazado',
      `Tu propuesta por "${title}" ha sido rechazada.`,
      this.listingLink(listingId),
    );
  }

  async sale(
    sellerUuid: string,
    orderId: number,
    title: string,
    amount: number,
  ): Promise<void> {
    await this.send(
      sellerUuid,
      'wigglypop.sale',
      '¡Has vendido!',
      `"${title}" se ha vendido por ${amount}.`,
      this.orderLink(orderId),
    );
  }

  async auctionWon(
    winnerUuid: string,
    orderId: number,
    title: string,
    amount: number,
  ): Promise<void> {
    await this.send(
      winnerUuid,
      'wigglypop.auction.won',
      '¡Has ganado la subasta!',
      `Has ganado "${title}" por ${amount}.`,
      this.orderLink(orderId),
    );
  }

  async auctionLost(
    bidderUuid: string,
    listingId: number,
    title: string,
  ): Promise<void> {
    await this.send(
      bidderUuid,
      'wigglypop.auction.lost',
      'Subasta terminada',
      `No has ganado "${title}".`,
      this.bidLink(listingId),
    );
  }

  async auctionNoBids(
    sellerUuid: string,
    listingId: number,
    title: string,
  ): Promise<void> {
    await this.send(
      sellerUuid,
      'wigglypop.auction.nobids',
      'Subasta sin pujas',
      `"${title}" ha terminado sin pujas y se ha cancelado.`,
      this.listingLink(listingId),
    );
  }

  async orderTransferred(
    buyerUuid: string,
    orderId: number,
    code: string,
  ): Promise<void> {
    await this.send(
      buyerUuid,
      'wigglypop.order.transferred',
      'Entrega marcada',
      `El vendedor ha marcado el pedido ${code} como entregado. Confírmalo para liberar el pago.`,
      this.orderLink(orderId),
    );
  }

  async orderConfirmed(
    sellerUuid: string,
    orderId: number,
    code: string,
    amount: number,
  ): Promise<void> {
    await this.send(
      sellerUuid,
      'wigglypop.order.confirmed',
      'Pago liberado',
      `El comprador ha confirmado el pedido ${code}. Has recibido ${amount}.`,
      this.orderLink(orderId),
    );
  }

  /**
   * The order was cancelled and refunded. The buyer hears the amount; every seller on it hears
   * that the sale fell through (N6: it used to reach the buyer only).
   */
  async orderCancelled(order: {
    id: number;
    code: string;
    total: number;
    buyerUuid: string;
    lines: Array<{ sellerUuid: string }>;
  }): Promise<void> {
    await this.send(
      order.buyerUuid,
      'wigglypop.order.cancelled',
      'Pedido cancelado',
      `El pedido ${order.code} se ha cancelado y se te han devuelto ${order.total}.`,
      this.orderLink(order.id),
    );
    for (const sellerUuid of new Set(order.lines.map((l) => l.sellerUuid))) {
      if (sellerUuid === order.buyerUuid) continue;
      await this.send(
        sellerUuid,
        'wigglypop.order.cancelled',
        'Venta cancelada',
        `El pedido ${order.code} se ha cancelado antes de entregarlo.`,
        this.orderLink(order.id),
      );
    }
  }

  /** An incident was opened: the other side hears it, and every ROTOM_ADMIN has one to resolve. */
  async incidentOpened(
    order: { id: number; code: string },
    openerUuid: string,
    otherUuids: string[],
    adminUuids: string[],
  ): Promise<void> {
    const others = new Set(otherUuids.filter((u) => u !== openerUuid));
    for (const uuid of others) {
      await this.send(
        uuid,
        'wigglypop.order.incident',
        'Incidencia abierta',
        `Se ha abierto una incidencia en el pedido ${order.code}. El pago queda retenido hasta que un administrador la resuelva.`,
        this.orderLink(order.id),
      );
    }
    for (const uuid of new Set(adminUuids)) {
      if (uuid === openerUuid || others.has(uuid)) continue;
      await this.send(
        uuid,
        'wigglypop.order.incident',
        'Incidencia pendiente de resolver',
        `El pedido ${order.code} tiene una incidencia abierta que necesita un administrador.`,
        this.orderLink(order.id),
      );
    }
  }

  /** An admin resolved an incident: buyer and sellers hear which way it went. */
  async incidentResolved(
    order: {
      id: number;
      code: string;
      total: number;
      buyerUuid: string;
      lines: Array<{ sellerUuid: string; lineTotal: number }>;
    },
    resolution: 'liberar' | 'devolver',
  ): Promise<void> {
    const link = this.orderLink(order.id);
    await this.send(
      order.buyerUuid,
      'wigglypop.order.incident.resolved',
      'Incidencia resuelta',
      resolution === 'devolver'
        ? `Un administrador ha resuelto la incidencia del pedido ${order.code}: se te han devuelto ${order.total}.`
        : `Un administrador ha resuelto la incidencia del pedido ${order.code}: el pago se ha liberado al vendedor.`,
      link,
    );
    for (const line of order.lines) {
      if (line.sellerUuid === order.buyerUuid) continue;
      await this.send(
        line.sellerUuid,
        'wigglypop.order.incident.resolved',
        'Incidencia resuelta',
        resolution === 'liberar'
          ? `Un administrador ha resuelto la incidencia del pedido ${order.code}: has recibido ${line.lineTotal}.`
          : `Un administrador ha resuelto la incidencia del pedido ${order.code}: el pago se ha devuelto al comprador.`,
        link,
      );
    }
  }
}
