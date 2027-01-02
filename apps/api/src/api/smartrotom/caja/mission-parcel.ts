import { BadRequestException } from '@nestjs/common';
import type { CajaSource } from './dto/claim-caja.dto';
import type { ClaimedRow } from './repositories/caja.repository';

/** A mission parcel is never spent in one step: only `reserve` + `confirm` hands it over. */
export function refuseMissionClaim(source: CajaSource): void {
  if (source === 'misiones') throw new BadRequestException();
}

/** Exactly one parcel per request, from a client that knows the parcel protocol. */
export function assertMissionRequest(ids?: number[], version?: number): void {
  if (
    version !== 1 ||
    !ids ||
    ids.length !== 1 ||
    !Number.isSafeInteger(ids[0]) ||
    ids[0] <= 0
  )
    throw new BadRequestException();
}

/** The reserved row must be the one asked for, with its parcel key and a stack of 1 to 64. */
export function missionParcelKey(
  reservationId: string | null,
  rows: ClaimedRow[],
  id?: number,
): string {
  const row = rows[0];
  if (
    !reservationId ||
    rows.length !== 1 ||
    row.id !== id ||
    row.itemType !== 'item' ||
    !row.itemData ||
    !/^[0-9a-f]{64}$/.test(row.itemData) ||
    !Number.isInteger(row.granted) ||
    row.granted < 1 ||
    row.granted > 64
  )
    throw new BadRequestException();
  return row.itemData;
}
