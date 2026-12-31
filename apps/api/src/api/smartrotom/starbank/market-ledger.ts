import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  HttpCode,
  Inject,
  Injectable,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Public } from '@api/_utils/decorators/public.decorator';
import { GameServerAuthGuard } from '@api/_utils/guards/game-server-auth.guard';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { env } from '@/config/env';
import { sql } from 'drizzle-orm';
import type { MySql2Database } from 'drizzle-orm/mysql2';
import { z } from 'zod';
import { VEHICLES_ACCOUNT } from './house-accounts';

const uuid = z.uuid().lowercase();
const lookup = z.strictObject({
  server: uuid,
  operationId: z.uuidv4().lowercase(),
});
const base = lookup.extend({
  offerId: z.uuidv4().lowercase(),
  vin: uuid,

  amount: z.int().positive(),
});
const sale = z.union([
  base.extend({ buyer: uuid, seller: uuid }),
  base.extend({
    kind: z.literal('BUYBACK'),
    seller: uuid,
    source: z.uuidv4().lowercase(),
    catalogue: z.int().positive(),
  }),
  base.extend({ kind: z.literal('IMPOUND'), buyer: uuid }),
]);
type Sale = z.infer<typeof sale>;
function validate<T extends z.infer<typeof lookup>>(
  schema: z.ZodType<T>,
  raw: unknown,
): T {
  const result = schema.safeParse(raw);
  if (!result.success) throw new BadRequestException();
  const { server } = result.data;
  if (server !== env.MC_WORLD || server !== env.STARBANK_VEHICLE_SERVER)
    throw new ForbiddenException();
  return result.data;
}
function ensure(ok: unknown): asserts ok {
  if (!ok) throw new ConflictException();
}
type Row = { terms: string; receipt: string | null };
type Account = {
  id: number;
  balance: number;
  uuid: string | null;
  type: string;
  name: string;
};

@Injectable()
export class MarketLedger {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}
  async receipt(raw: unknown) {
    const { server, operationId } = validate(lookup, raw);
    const [rows] = await this.db.execute(
      sql`SELECT receipt FROM rotom_starbank_market_receipts WHERE server=${server} AND operation_id=${operationId}`,
    );
    const row = (rows as unknown as Pick<Row, 'receipt'>[])[0];
    return row?.receipt
      ? JSON.parse(row.receipt)
      : { server, operationId, status: 'MISSING' };
  }
  async settle(raw: unknown) {
    const request: Sale = validate(sale, raw);
    const { server, operationId, offerId, amount } = request;
    const buyer = 'buyer' in request ? request.buyer : null;
    const seller = 'seller' in request ? request.seller : null;
    const privateSale = !!(buyer && seller);
    if (buyer === seller) throw new BadRequestException();
    const terms = JSON.stringify(request);
    return this.db.transaction(async (tx) => {
      // Lock both the reference and the signed offer before debiting any account.
      await tx.execute(sql`INSERT INTO rotom_starbank_market_receipts(operation_id,server,offer_id,terms)
    VALUES(${operationId},${server},${offerId},${terms}) ON DUPLICATE KEY UPDATE operation_id=operation_id`);
      const [rows] = await tx.execute(
        sql`SELECT terms,receipt FROM rotom_starbank_market_receipts WHERE operation_id=${operationId} FOR UPDATE`,
      );
      const row = (rows as unknown as Row[])[0];
      ensure(row && row.terms === terms);
      if (row.receipt) return JSON.parse(row.receipt);
      if ('kind' in request && request.kind === 'BUYBACK') {
        // Settlement references come from the VIN-bound server journal, never from a phone.
        const [existing] = await tx.execute(
          sql`SELECT operation_id FROM rotom_starbank_market_receipts WHERE server=${server} AND (purchase_source=${request.source} OR retired_vin=${request.vin}) FOR UPDATE`,
        );
        ensure(!(existing as unknown as Row[]).length);
        const [purchases] =
          await tx.execute(sql`SELECT payload,decided_at FROM rotom_starbank_vehicle_receipts
          WHERE operation_id=${request.source} AND server=${server} AND decision='accepted'
          AND NOT EXISTS (SELECT 1 FROM rotom_starbank_vehicle_receipts WHERE original_operation_id=${request.source} AND decision='accepted') FOR UPDATE`);
        const purchase = (
          purchases as unknown as { payload: string; decided_at: number }[]
        )[0];
        let paid: number, when: number;
        if (purchase) {
          const original = JSON.parse(purchase.payload);
          ensure(original.kind === 'PURCHASE' && original.uuid === seller);
          paid = original.amount;
          when = Number(purchase.decided_at);
        } else {
          const [sales] = await tx.execute(
            sql`SELECT receipt FROM rotom_starbank_market_receipts WHERE operation_id=${request.source} AND server=${server} FOR UPDATE`,
          );
          const original = JSON.parse(
            (sales as unknown as Row[])[0]?.receipt ?? 'null',
          );
          ensure(
            original?.status === 'OK' &&
              !original.kind &&
              original.vin === request.vin &&
              original.buyer === seller,
          );
          paid = original.amount;
          when = original.decidedAt;
        }
        ensure(
          Number.isSafeInteger(paid) &&
            when > 0 &&
            Date.now() - when >= 86400000 &&
            BigInt(amount) ===
              (BigInt(Math.min(paid, request.catalogue)) * 2n) / 5n,
        );
      }
      const [data] =
        await tx.execute(sql`SELECT a.id,a.balance,a.type,a.name,u.uuid FROM rotom_starbank_accounts a
    LEFT JOIN rotom_starbank_user_accounts u ON u.account_id=a.id
    WHERE a.archived_at IS NULL AND ((a.type='MAIN' AND u.role='TITULAR' AND u.uuid IN (${buyer},${seller}))
     OR (a.type='SERVICE' AND a.name=${VEHICLES_ACCOUNT.name})) ORDER BY a.id FOR UPDATE`);
      const accounts = data as unknown as Account[];
      const customer = accounts.find(
        (a) => a.type === 'MAIN' && a.uuid === buyer,
      );
      const vendor = accounts.find(
        (a) => a.type === 'MAIN' && a.uuid === seller,
      );
      const house = accounts.find(
        (a) => a.type === 'SERVICE' && a.uuid === null,
      );
      const payer = buyer ? customer : house;
      const payee = seller ? vendor : house;
      const count = privateSale ? 3 : 2;
      ensure(
        accounts.length === count &&
          payer &&
          payee &&
          house &&
          new Set(accounts.map((a) => a.id)).size === count,
      );
      for (const a of accounts) {
        a.balance = Number(a.balance);
        ensure(Number.isSafeInteger(a.balance));
      }
      const transfers: number[] = [];
      async function move(
        from: Account,
        to: Account,
        value: number,
        type: string,
      ) {
        ensure(from.balance >= value);
        from.balance -= value;
        to.balance += value;
        ensure(Number.isSafeInteger(to.balance));
        const [result] =
          await tx.execute(sql`INSERT INTO rotom_starbank_transactions
     (from_account_id,to_account_id,amount,from_balance,to_balance,reason,type,idempotency_key,actor_uuid)
     VALUES(${from.id},${to.id},${value},${from.balance},${to.balance},${'Compraventa ' + offerId},${type},${'vehicle-market/' + operationId + '/' + type},${buyer ?? seller})`);
        transfers.push(Number((result as { insertId: number }).insertId));
      }
      const accepted = payer.balance >= amount;
      const fee = accepted && privateSale ? Math.floor(amount / 20) : 0;
      const net = accepted ? amount - fee : 0;
      if (accepted) {
        if (privateSale) {
          await move(payer, house, amount, 'MERCADO');
          await move(house, payee, net, 'VENTA_P2P');
        } else {
          if ('kind' in request && request.kind === 'BUYBACK') {
            await tx.execute(
              sql`UPDATE rotom_starbank_market_receipts SET retired_vin=${request.vin},purchase_source=${request.source} WHERE operation_id=${operationId}`,
            );
          }
          await move(payer, payee, amount, buyer ? 'TASA' : 'VENTA');
        }
        for (const a of accounts)
          await tx.execute(
            sql`UPDATE rotom_starbank_accounts SET balance=${a.balance} WHERE id=${a.id}`,
          );
      }
      const receipt = {
        ...request,
        status: accepted ? 'OK' : 'DECLINED',
        fee,
        net,
        transfers,
        decidedAt: Date.now(),
      };
      await tx.execute(
        sql`UPDATE rotom_starbank_market_receipts SET receipt=${JSON.stringify(receipt)} WHERE operation_id=${operationId}`,
      );
      return receipt;
    });
  }
}
@Controller('smartrotom/starbank/vehicle/market')
@UseGuards(GameServerAuthGuard)
export class MarketController {
  constructor(private readonly ledger: MarketLedger) {}
  @Public()
  @Post('settle')
  @HttpCode(200)
  settle(@Body() body: unknown) {
    return this.ledger.settle(body);
  }
  @Public()
  @Post('receipt')
  @HttpCode(200)
  receipt(@Body() body: unknown) {
    return this.ledger.receipt(body);
  }
}
