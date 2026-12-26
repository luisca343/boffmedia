import { Injectable } from '@nestjs/common';
import { NotFoundError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { AuditoriaService } from '../../_shared/auditoria.service';
import { PeopleRepository } from '../../_shared/people.repository';
import { toPersonRef } from '../../_shared/entities/person-ref.entity';
import { PoblacionRepository } from '../poblacion.repository';
import { OFICIOS, oficioOf, type OficioId } from './oficios.constants';
import type { SyncOficiosDto } from './oficios.dto';
import type { OficioEntity, SyncOficiosEntity } from './oficios.entity';
import { OficiosRepository } from './oficios.repository';
import { OficiosServerClient } from './oficios-server.client';

/** Who the ledger names when the game server, not an officer, is behind the row. */
const SYSTEM_ACTOR = 'system';

/**
 * The trades of Población. This list decides and the game server follows: a change is written here first, then sent.
 * If the game server does not answer, the change waits and is applied the next time the server compares its list.
 */
@Injectable()
export class OficiosService {
  /** Sends go one at a time, so an older list never lands on top of a newer one. */
  private sending: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly oficiosRepository: OficiosRepository,
    private readonly poblacionRepository: PoblacionRepository,
    private readonly peopleRepository: PeopleRepository,
    private readonly auditoriaService: AuditoriaService,
    private readonly serverClient: OficiosServerClient,
  ) {}

  async list(): Promise<OficioEntity[]> {
    const [rows, server] = await Promise.all([
      this.oficiosRepository.list(),
      this.oficiosRepository.listServer(),
    ]);
    const held = rows.filter((r) => r.active);
    const names = await this.peopleRepository.findUsernames(
      held.flatMap((r) => [r.uuid, r.grantedBy]),
    );
    return OFICIOS.map((id) => ({
      id,
      holders: held
        .filter((r) => r.oficio === id)
        .map((r) => ({
          uuid: r.uuid,
          username: names.get(r.uuid) ?? null,
          since: r.grantedAt,
          grantedBy: toPersonRef(r.grantedBy, names),
          applied: r.appliedAt !== null,
        })),
      pending: rows.filter((r) => r.oficio === id && !r.appliedAt).length,
      checkedAt: server.find((s) => s.oficio === id)?.checkedAt ?? null,
    }));
  }

  async grant(
    requested: string,
    uuid: string,
    officer: string,
  ): Promise<OficioEntity[]> {
    const oficio = this.known(requested);
    const person = await this.poblacionRepository.findUserByUuid(uuid);
    if (!person) {
      throw new NotFoundError(
        ApiErrorCode.GOB_CITIZEN_NOT_FOUND,
        `No citizen with uuid ${uuid}`,
      );
    }

    if (!(await this.holds(person.uuid, oficio))) {
      await this.oficiosRepository.grant(person.uuid, oficio, officer);
      await this.log(officer, 'grant', oficio, person.uuid);
      await this.send(person.uuid);
    }
    return this.list();
  }

  async revoke(
    requested: string,
    uuid: string,
    officer: string,
  ): Promise<OficioEntity[]> {
    const oficio = this.known(requested);
    if (await this.holds(uuid, oficio)) {
      await this.oficiosRepository.revoke(uuid, oficio, officer);
      await this.log(officer, 'revoke', oficio, uuid);
      await this.send(uuid);
    }
    return this.list();
  }

  /** «Volver a intentar»: sends what is waiting, and stops at the first silence. */
  async retry(): Promise<OficioEntity[]> {
    const rows = await this.oficiosRepository.list();
    const waiting = new Set(
      rows.filter((r) => !r.appliedAt).map((r) => r.uuid),
    );
    for (const uuid of waiting) {
      if (!(await this.send(uuid))) break;
    }
    return this.list();
  }

  /**
   * The game server says who is in each group and gets back who must be. It asks when it starts, when someone comes
   * in and every few minutes, so a change that could not be sent is never lost.
   */
  async sync(report: SyncOficiosDto): Promise<SyncOficiosEntity> {
    const oficios: SyncOficiosEntity['oficios'] = [];
    for (const { id, uuids } of report.oficios) {
      const there = new Set(uuids.map((u) => u.toLowerCase()));
      const imported = await this.oficiosRepository.importOnce(id, [...there]);
      for (const uuid of imported) {
        await this.log(SYSTEM_ACTOR, 'import', id, uuid);
      }
      const rows = (await this.oficiosRepository.list()).filter(
        (r) => r.oficio === id,
      );
      for (const row of rows) {
        const same = row.active === there.has(row.uuid);
        if (same === (row.appliedAt !== null)) continue;
        await this.oficiosRepository.setApplied(
          row.uuid,
          id,
          row.active,
          same ? new Date() : null,
        );
      }
      await this.oficiosRepository.touchServer(id);
      oficios.push({
        id,
        uuids: rows.filter((r) => r.active).map((r) => r.uuid),
      });
    }
    return { oficios };
  }

  private known(requested: string): OficioId {
    const oficio = oficioOf(requested);
    if (!oficio) {
      throw new NotFoundError(
        ApiErrorCode.GOB_OFICIO_NOT_FOUND,
        `${requested} is not a trade`,
      );
    }
    return oficio;
  }

  private async holds(uuid: string, oficio: OficioId): Promise<boolean> {
    const rows = await this.oficiosRepository.forPerson(uuid);
    return rows.some((r) => r.oficio === oficio && r.active);
  }

  private log(
    actorUuid: string,
    action: string,
    oficio: OficioId,
    uuid: string,
  ): Promise<void> {
    return this.auditoriaService.log({
      actorUuid,
      action,
      target: `oficio ${oficio} → ${uuid}`,
      dep: 'poblacion',
    });
  }

  private send(uuid: string): Promise<boolean> {
    const next = this.sending.then(async () => {
      // Read when its turn comes: it is the list of that moment, not the one of the click.
      const rows = await this.oficiosRepository.forPerson(uuid);
      const active = OFICIOS.filter((id) =>
        rows.some((r) => r.oficio === id && r.active),
      );
      const done = await this.serverClient.apply(uuid, active);
      if (!done) return false;
      for (const id of done) {
        await this.oficiosRepository.setApplied(
          uuid,
          id,
          active.includes(id),
          new Date(),
        );
      }
      return true;
    });
    this.sending = next.catch(() => undefined);
    return next;
  }
}
