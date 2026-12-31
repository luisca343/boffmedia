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
import { sql, SQL } from 'drizzle-orm';
import type { MySql2Database } from 'drizzle-orm/mysql2';
import { z } from 'zod';
import {
  SYSTEM_ACCOUNT,
  PRIVATE_ESCROW,
  SERVICE_ESCROW,
  SERVICE_REVENUE,
  HouseAccount,
} from './house-accounts';

const money = z.int().nonnegative();
const key = z.string().regex(/^[a-zA-Z0-9_.:/-]{1,128}$/);
const person = z.uuid().lowercase();
const request = z.strictObject({
  server: key,
  job: person,
  kind: z.enum(['PUBLIC', 'PRIVATE', 'RENTAL', 'FUEL', 'EXTRA']),
  payer: z.union([person, z.literal('')]),
  version: key,
  lots: z
    .array(z.strictObject({ site: key, amount: money.positive(), fee: money }))
    .min(1)
    .max(128),
  operation: z.strictObject({
    slot: z.int().min(-1),
    action: z.enum(['OPEN', 'PAY', 'RETURN', 'CAPTURE']),
    worker: z.union([person, z.literal('')]),
    site: z.union([key, z.literal('')]),
    amount: money,
    evidence: z.string().max(160),
  }),
});
type Command = z.infer<typeof request>;
type Receipt = {
  operation: Command['operation'];
  status: 'OK' | 'DECLINED';
  charged: number;
  released: number;
  transfers: number[];
};
type Account = { id: number; balance: number };
function check(ok: unknown): asserts ok {
  if (!ok) throw new ConflictException();
}

// Only server-originated evidence is admissible. One terminal decision per slot,
// including a release. Reads compare the entire original intent before replay.
@Injectable()
export class ServiceLedger {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async available(body: unknown) {
    const parsed = z
      .strictObject({ server: key, player: person })
      .safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const { server, player } = parsed.data;
    if (server !== env.STARBANK_VEHICLE_SERVER || server !== env.MC_WORLD)
      throw new ForbiddenException();
    return this.db.transaction(async (tx) => {
      const [rows] =
        await tx.execute(sql`SELECT a.id,a.balance FROM rotom_starbank_accounts a
        LEFT JOIN rotom_starbank_user_accounts u ON u.account_id=a.id
        WHERE a.archived_at IS NULL AND a.type=${'MAIN'} AND u.uuid=${player} AND u.role=${'TITULAR'} FOR UPDATE`);
      const accounts = rows as unknown as { balance: number }[];
      check(
        accounts.length === 1 &&
          Number.isSafeInteger(Number(accounts[0].balance)),
      );
      return { server, player, balance: Number(accounts[0].balance) };
    });
  }

  execute(body: unknown, lookup: boolean) {
    const parsed = request.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const { operation: op, ...contract } = parsed.data;
    const { server, job, kind, payer, lots } = contract;
    if (server !== env.STARBANK_VEHICLE_SERVER || server !== env.MC_WORLD)
      throw new ForbiddenException();
    const publicJob = kind === 'PUBLIC',
      freight = kind === 'PRIVATE';
    const total = lots.reduce((a, l) => a + l.amount, 0);
    check(Number.isSafeInteger(total));
    check(publicJob === !payer && (publicJob || freight || lots.length === 1));
    check(
      lots.every((l) =>
        kind === 'RENTAL' ? l.fee > 0 && l.fee <= l.amount : !l.fee,
      ),
    );
    const opening = op.slot === -1;
    const lot = lots[op.slot];
    if (opening) {
      check(
        op.action === 'OPEN' &&
          publicJob === !!op.worker &&
          !op.site &&
          !op.amount &&
          !op.evidence,
      );
    } else {
      check(
        lot &&
          op.site === lot.site &&
          op.evidence.trim() &&
          op.amount <= lot.amount,
      );
      switch (op.action) {
        case 'PAY':
          check(
            (publicJob || freight) &&
              op.worker &&
              op.worker !== payer &&
              op.amount === lot.amount &&
              key.safeParse(op.evidence).success,
          );
          break;
        case 'RETURN':
          check(!op.worker && !op.amount);
          break;
        case 'CAPTURE':
          check(!publicJob && !freight && !op.worker && op.amount >= lot.fee);
          break;
        default:
          throw new BadRequestException();
      }
    }
    const terms = JSON.stringify(contract);
    return this.db.transaction(async (tx) => {
      async function rows<T>(statement: SQL) {
        return (await tx.execute(statement))[0] as unknown as T[];
      }
      if (opening && !lookup) {
        await tx.execute(sql`INSERT INTO rotom_starbank_services (service_id,contract,receipts)
          VALUES (${job},${terms},${'{}'}) ON DUPLICATE KEY UPDATE service_id=service_id`);
      }
      const [row] = await rows<{
        contract: string;
        receipts: string;
      }>(sql`SELECT contract,receipts
        FROM rotom_starbank_services WHERE service_id=${job} FOR UPDATE`);
      if (!row && lookup) return { status: 'MISSING', command: parsed.data };
      check(row && row.contract === terms);
      const receipts: Record<string, Receipt> = JSON.parse(row.receipts);
      const saved = receipts[op.slot];
      if (saved) {
        check(JSON.stringify(saved.operation) === JSON.stringify(op));
        return { ...saved, command: parsed.data };
      }
      if (lookup) return { status: 'MISSING', command: parsed.data };
      check(opening || receipts[-1]?.status === 'OK');
      if (op.action === 'PAY') {
        if (publicJob) check(op.worker === receipts[-1].operation.worker);
        const [claim] =
          await tx.execute(sql`INSERT IGNORE INTO rotom_starbank_service_proofs
          (proof,service_id,lot) VALUES (${op.evidence},${job},${op.slot})`);
        check((claim as { affectedRows: number }).affectedRows === 1);
      }
      const receipt: Receipt = {
        operation: op,
        status: 'OK',
        charged: 0,
        released: 0,
        transfers: [],
      };
      const accounts = new Map<number, Account>();
      async function resolve(ref: string | HouseAccount) {
        const match =
          typeof ref === 'string'
            ? sql`a.type=${'MAIN'} AND u.uuid=${ref} AND u.role=${'TITULAR'}`
            : sql`a.type=${ref.type} AND a.name=${ref.name} AND a.name_scope=${''} AND u.uuid IS NULL`;
        const found =
          await rows<Account>(sql`SELECT a.id,a.balance FROM rotom_starbank_accounts a
          LEFT JOIN rotom_starbank_user_accounts u ON u.account_id=a.id
          WHERE a.archived_at IS NULL AND ${match} FOR UPDATE`);
        check(found.length === 1);
        const account = found[0];
        account.balance = Number(account.balance);
        check(Number.isSafeInteger(account.balance));
        accounts.set(account.id, account);
        return account;
      }
      async function transfer(
        from: Account,
        to: Account,
        amount: number,
        type: string,
        mint = false,
      ) {
        if (!amount) return;
        check(from.id !== to.id && (mint || from.balance >= amount));
        from.balance -= amount;
        to.balance += amount;
        check(
          Number.isSafeInteger(from.balance) &&
            Number.isSafeInteger(to.balance),
        );
        const id =
          'service/' + job + '/' + op.slot + '/' + op.action + '/' + type;
        const [result] =
          await tx.execute(sql`INSERT INTO rotom_starbank_transactions
          (from_account_id,to_account_id,amount,from_balance,to_balance,reason,type,idempotency_key,actor_uuid)
          VALUES (${from.id},${to.id},${amount},${from.balance},${to.balance},${kind + ' ' + id},${type},${id},${op.worker || payer})`);
        receipt.transfers.push(
          Number((result as { insertId: number }).insertId),
        );
      }
      if (publicJob) {
        if (op.action === 'PAY') {
          await transfer(
            await resolve(SYSTEM_ACCOUNT),
            await resolve(op.worker),
            op.amount,
            'PREMIO',
            true,
          );
          receipt.charged = op.amount;
        }
      } else {
        const escrow = await resolve(freight ? PRIVATE_ESCROW : SERVICE_ESCROW);
        if (opening) {
          const sender = await resolve(payer);
          if (sender.balance < total) receipt.status = 'DECLINED';
          else {
            await transfer(sender, escrow, total, 'DEPOSITO');
            receipt.charged = total;
          }
        } else {
          receipt.charged = op.amount;
          receipt.released = lot.amount - op.amount;
          if (op.amount)
            await transfer(
              escrow,
              await resolve(freight ? op.worker : SERVICE_REVENUE),
              op.amount,
              freight ? 'TRANSFERENCIA' : 'COMPRA',
            );
          if (receipt.released)
            await transfer(
              escrow,
              await resolve(payer),
              receipt.released,
              'RETIRO',
            );
        }
      }
      for (const a of accounts.values()) {
        await tx.execute(
          sql`UPDATE rotom_starbank_accounts SET balance=${a.balance} WHERE id=${a.id}`,
        );
      }
      receipts[op.slot] = receipt;
      await tx.execute(sql`UPDATE rotom_starbank_services SET receipts=${JSON.stringify(receipts)}
        WHERE service_id=${job}`);
      return { ...receipt, command: parsed.data };
    });
  }
}

@Controller('smartrotom/starbank/services')
@UseGuards(GameServerAuthGuard)
export class ServiceController {
  constructor(@Inject(ServiceLedger) private readonly bank: ServiceLedger) {}
  @Public()
  @Post('available')
  @HttpCode(200)
  available(@Body() body: unknown) {
    return this.bank.available(body);
  }
  @Public()
  @Post('receipt')
  @HttpCode(200)
  receipt(@Body() body: unknown) {
    return this.bank.execute(body, true);
  }
  @Public()
  @Post('settle')
  @HttpCode(200)
  settle(@Body() body: unknown) {
    return this.bank.execute(body, false);
  }
}
