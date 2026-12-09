import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import {
  starBankAccounts,
  starBankTransactions,
  starBankUserAccounts,
} from '../../_db/schema/SmartRotomStarBank';
import {
  wigglypopListingItems,
  wigglypopListings,
  wigglypopOrders,
  wigglypopOrderLines,
  wigglypopReviews,
  wigglypopWatchlist,
} from '../../_db/schema/SmartRotomWigglypop';
import { AccountType } from '../../api/smartrotom/starbank/enums/account-type.enum';
import { TransactionType } from '../../api/smartrotom/starbank/enums/transaction-type.enum';
import {
  MARKET_ACCOUNT,
  SYSTEM_ACCOUNT,
} from '../../api/smartrotom/starbank/house-accounts';
import { DELIVERY } from '../../api/smartrotom/wigglypop/_shared/custody-state';
import { computeFee } from '../../api/smartrotom/wigglypop/_shared/pricing';
import type { Player } from './players';
import { ensureId, insertId, type SeedTransaction } from './rows';

async function mainAccount(tx: SeedTransaction, player: Player) {
  const [account] = await tx
    .select({ id: starBankAccounts.id })
    .from(starBankAccounts)
    .innerJoin(
      starBankUserAccounts,
      eq(starBankUserAccounts.accountId, starBankAccounts.id),
    )
    .where(
      and(
        eq(starBankUserAccounts.uuid, player.uuid),
        eq(starBankAccounts.type, AccountType.MAIN),
      ),
    )
    .orderBy(asc(starBankAccounts.id))
    .limit(1);
  if (account) return account.id;
  const name = 'Cuenta · ' + player.name;
  const id = await insertId(tx, starBankAccounts, {
    name,
    type: AccountType.MAIN,
  });
  await tx
    .insert(starBankUserAccounts)
    .values({ uuid: player.uuid, accountId: id });
  return id;
}

async function houseAccount(tx: SeedTransaction, house: typeof SYSTEM_ACCOUNT) {
  const [account] = await tx
    .select({ id: starBankAccounts.id })
    .from(starBankAccounts)
    .where(eq(starBankAccounts.type, house.type))
    .orderBy(asc(starBankAccounts.id))
    .limit(1);
  if (!account)
    throw new Error(
      'Missing StarBank house account. Load the system bootstrap first: ' +
        house.name,
    );
  return account.id;
}

async function transfer(
  tx: SeedTransaction,
  entry: {
    fromAccountId: number;
    toAccountId: number;
    amount: number;
    type: TransactionType;
    reason: string;
    key: string;
  },
) {
  const { fromAccountId, toAccountId, amount, type, reason, key } = entry;
  const accounts = await tx
    .select()
    .from(starBankAccounts)
    .where(inArray(starBankAccounts.id, [fromAccountId, toAccountId]))
    .orderBy(asc(starBankAccounts.id))
    .for('update');
  const from = accounts.find(({ id }) => id === fromAccountId);
  const to = accounts.find(({ id }) => id === toAccountId);
  if (!from || !to || from.id === to.id || amount <= 0)
    throw new Error('Invalid seed transfer: ' + key);
  const idempotencyKey = 'bofftest-roster:' + key;
  const [prior] = await tx
    .select({ id: starBankTransactions.id })
    .from(starBankTransactions)
    .where(
      and(
        eq(starBankTransactions.fromAccountId, from.id),
        eq(starBankTransactions.idempotencyKey, idempotencyKey),
      ),
    );
  if (prior) return prior.id;
  if (from.type !== AccountType.SYSTEM && from.balance < amount) {
    throw new Error('Seed transfer has insufficient funds: ' + key);
  }
  const fromBalance = from.balance - amount;
  const toBalance = to.balance + amount;
  await tx
    .update(starBankAccounts)
    .set({ balance: fromBalance })
    .where(eq(starBankAccounts.id, from.id));
  await tx
    .update(starBankAccounts)
    .set({ balance: toBalance })
    .where(eq(starBankAccounts.id, to.id));
  return insertId(tx, starBankTransactions, {
    fromAccountId,
    toAccountId,
    amount,
    fromBalance,
    toBalance,
    type,
    reason,
    idempotencyKey,
  });
}

const LISTINGS = [
  ['pixelmon:great_ball', 'Super Ball', 'pokeballs', 5, 600],
  ['pixelmon:potion', 'Poción', 'curacion', 4, 250],
  ['pixelmon:escape_rope', 'Cuerda Huida', 'otros', 2, 550],
  ['pixelmon:antidote', 'Antídoto', 'curacion', 3, 150],
  ['pixelmon:awakening', 'Despertar', 'curacion', 2, 180],
  ['pixelmon:revive', 'Revivir', 'curacion', 2, 700],
  ['pixelmon:poke_ball', 'Poké Ball', 'pokeballs', 6, 125],
  ['pixelmon:repel', 'Repelente', 'otros', 3, 300],
] as const;

export async function seedEconomy(tx: SeedTransaction, players: Player[]) {
  const system = await houseAccount(tx, SYSTEM_ACCOUNT);
  const market = await houseAccount(tx, MARKET_ACCOUNT);
  const accounts: number[] = [];
  for (const [index, player] of players.entries()) {
    const id = await mainAccount(tx, player);
    accounts.push(id);
    await transfer(tx, {
      fromAccountId: system,
      toAccountId: id,
      amount: 10_000 + index * 1_250,
      type: TransactionType.AJUSTE,
      reason: 'Ingreso de bienvenida',
      key: 'welcome:' + player.uuid,
    });
  }

  for (const [index, reason] of [
    'Taxi a NPCs',
    'Reserva para el torneo',
    'Aportación al taller',
    'Objetos para la expedición',
  ].entries()) {
    await transfer(tx, {
      fromAccountId: accounts[index + 4],
      toAccountId: accounts[index + 10],
      amount: 369 + index * 131,
      type: TransactionType.TRANSFERENCIA,
      reason,
      key: 'transfer:' + index,
    });
  }
  await transfer(tx, {
    fromAccountId: system,
    toAccountId: accounts[2],
    amount: 1_012,
    type: TransactionType.DERROTA_ENTRENADOR,
    reason: 'Derrota de entrenador',
    key: 'trainer-win',
  });

  for (const [
    index,
    [itemId, itemName, category, qty, unitPrice],
  ] of LISTINGS.entries()) {
    const seller = players[index + 1];
    const buyer = players[index + 10];
    const code = 'BOFFTEST-SELL-' + (index + 1);
    const paid = index < 3;
    const price = qty * unitPrice;
    const [existing] = await tx
      .select({ id: wigglypopListings.id })
      .from(wigglypopListings)
      .where(eq(wigglypopListings.code, code));
    if (existing) continue; // Each listing and any settlement commit together.
    const listingId = await insertId(tx, wigglypopListings, {
      code,
      sellerUuid: seller.uuid,
      kind: 'items',
      format: 'fixed',
      escrow: false,
      title: qty + ' × ' + itemName,
      note: 'Entrega en el mercado de Puerto Wingull.',
      price,
      value: price,
      views: 7 + index * 4,
    });
    await tx
      .insert(wigglypopListingItems)
      .values({ listingId, itemId, itemName, category, qty, unitPrice });
    if (!paid) {
      await tx
        .insert(wigglypopWatchlist)
        .values({ userUuid: buyer.uuid, listingId });
      continue;
    }

    const fee = computeFee(price);
    const escrowTxId = await transfer(tx, {
      fromAccountId: accounts[index + 10],
      toAccountId: market,
      amount: price + fee,
      type: TransactionType.MERCADO,
      reason: 'Compra de ' + itemName + ' en Wigglypop',
      key: code + ':escrow',
    });
    const settleTxId = await transfer(tx, {
      fromAccountId: market,
      toAccountId: accounts[index + 1],
      amount: price,
      type: TransactionType.VENTA_P2P,
      reason: 'Venta de ' + itemName + ' en Wigglypop',
      key: code + ':payout',
    });
    const orderCode = 'BOFFTEST-ORD-' + (index + 1);
    const orderId = await ensureId(
      tx,
      wigglypopOrders,
      eq(wigglypopOrders.code, orderCode),
      {
        code: orderCode,
        buyerUuid: buyer.uuid,
        subtotal: price,
        fee,
        total: price + fee,
        status: 'completado',
        escrowTxId,
        idempotencyKey: orderCode,
      },
    );
    const confirmedAt = new Date();
    await tx.insert(wigglypopOrderLines).values({
      orderId,
      listingId,
      sellerUuid: seller.uuid,
      kind: 'items',
      qty,
      unitPrice,
      lineTotal: price,
      deliveryStatus: DELIVERY.CONFIRMED,
      settleTxId,
      confirmedAt,
    });
    await tx
      .update(wigglypopListings)
      .set({
        status: 'vendido',
        soldAt: confirmedAt,
        soldFor: price,
        soldOrderId: orderId,
      })
      .where(eq(wigglypopListings.id, listingId));
    await tx
      .insert(wigglypopReviews)
      .values({
        orderId,
        reviewerUuid: buyer.uuid,
        sellerUuid: seller.uuid,
        rating: 5 - (index % 2),
        body: 'Entrega acordada en el embarcadero. Todo correcto.',
      })
      .onDuplicateKeyUpdate({ set: { orderId: sql`order_id` } });
  }
}
