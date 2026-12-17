import { Injectable } from '@nestjs/common';
import { NotFoundException } from '@/common/exceptions/app.exception';
import type {
  GobiernoActivo,
  GobiernoVia,
} from '@/_db/schema/SmartRotomGobierno';
import { AuditoriaService } from '../../_shared/auditoria.service';
import { PeopleRepository } from '../../_shared/people.repository';
import { toPersonRef } from '../../_shared/entities/person-ref.entity';
import {
  CreateActivoDto,
  CreateViaDto,
  ListActivosQueryDto,
  ListViasQueryDto,
  RevisionBodyDto,
  UpdateActivoDto,
  UpdateViaDto,
} from './dto/viaria.dto';
import {
  ActivoWriteData,
  ViariaRepository,
  ViaWriteData,
} from './viaria.repository';
import { revisionConflict, viaCodeTaken } from './viaria.errors';
import {
  GobiernoActivoEntity,
  GobiernoViaEntity,
} from './entities/viaria.entity';

// Every write is appended to the gobierno ledger with the field values before and after, so
// «Historial» can show what changed. Roads itself is not touched by this module (SL3).
const DEP = 'viaria';

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

/** The fields the ledger keeps. Revision and timestamps are not part of the change. */
function viaSnapshot(
  v: GobiernoVia | Partial<GobiernoVia>,
): Record<string, unknown> {
  return {
    code: v.code,
    name: v.name,
    category: v.category,
    ownership: v.ownership,
    requestedSpeed: v.requestedSpeed ?? null,
    withdrawn: !!v.deletedAt,
  };
}

function activoSnapshot(
  a: GobiernoActivo | Partial<GobiernoActivo>,
): Record<string, unknown> {
  return {
    type: a.type,
    segmentKey: a.segmentKey,
    positionPercent: a.positionPercent,
    direction: a.direction,
    state: a.state,
    signId: a.signId ?? null,
    withdrawn: !!a.deletedAt,
  };
}

/** The client echoes the revision it read; a different one means someone wrote in between. */
function assertRevision(current: Date, expected: string): void {
  if (current.getTime() !== new Date(expected).getTime()) {
    throw revisionConflict();
  }
}

@Injectable()
export class ViariaService {
  constructor(
    private readonly viariaRepository: ViariaRepository,
    private readonly auditoriaService: AuditoriaService,
    private readonly peopleRepository: PeopleRepository,
  ) {}

  // ==================== VÍAS ====================

  private async toViaEntities(
    rows: GobiernoVia[],
  ): Promise<GobiernoViaEntity[]> {
    const names = await this.peopleRepository.findUsernames(
      rows.map((r) => r.createdByUuid),
    );
    return rows.map((v) => ({
      id: v.id,
      code: v.code,
      name: v.name,
      category: v.category,
      ownership: v.ownership,
      requestedSpeed: v.requestedSpeed ?? null,
      revision: v.updatedAt.toISOString(),
      createdBy: toPersonRef(v.createdByUuid, names) as any,
      createdAt: v.createdAt,
    }));
  }

  async listVias(query: ListViasQueryDto): Promise<GobiernoViaEntity[]> {
    return this.toViaEntities(
      await this.viariaRepository.listVias(query.category),
    );
  }

  async getVia(id: number): Promise<GobiernoViaEntity> {
    const v = await this.viariaRepository.findVia(id);
    if (!v) throw new NotFoundException('Vía', id);
    const [entity] = await this.toViaEntities([v]);
    return entity;
  }

  async createVia(
    dto: CreateViaDto,
    actorUuid: string,
  ): Promise<GobiernoViaEntity> {
    const data = {
      code: normalizeCode(dto.code),
      name: dto.name.trim(),
      category: dto.category,
      ownership: dto.ownership,
      requestedSpeed: dto.requestedSpeed ?? null,
    };
    if (await this.viariaRepository.findViaByCode(data.code)) {
      throw viaCodeTaken(data.code);
    }
    const id = await this.viariaRepository.insertVia(data, actorUuid);
    await this.auditoriaService.log({
      actorUuid,
      action: 'via.crear',
      target: `vía ${data.code}`,
      dep: DEP,
      metadata: { before: null, after: viaSnapshot(data) },
    });
    return this.getVia(id);
  }

  async updateVia(
    id: number,
    dto: UpdateViaDto,
    actorUuid: string,
  ): Promise<GobiernoViaEntity> {
    const existing = await this.viariaRepository.findVia(id);
    if (!existing) throw new NotFoundException('Vía', id);
    assertRevision(existing.updatedAt, dto.expectedRevision);

    const patch: ViaWriteData = {};
    if (dto.code !== undefined) {
      patch.code = normalizeCode(dto.code);
      if (patch.code !== existing.code) {
        const taken = await this.viariaRepository.findViaByCode(patch.code);
        if (taken) throw viaCodeTaken(patch.code);
      }
    }
    if (dto.name !== undefined) patch.name = dto.name.trim();
    if (dto.category !== undefined) patch.category = dto.category;
    if (dto.ownership !== undefined) patch.ownership = dto.ownership;
    if (dto.requestedSpeed !== undefined)
      patch.requestedSpeed = dto.requestedSpeed;

    const now = new Date();
    const ok = await this.viariaRepository.updateViaIfRevision(
      id,
      existing.updatedAt,
      patch,
      now,
    );
    if (!ok) throw revisionConflict();

    await this.auditoriaService.log({
      actorUuid,
      action: 'via.editar',
      target: `vía ${patch.code ?? existing.code}`,
      dep: DEP,
      metadata: {
        before: viaSnapshot(existing),
        after: viaSnapshot({ ...existing, ...patch }),
      },
    });
    return this.getVia(id);
  }

  /** Logical withdrawal: the row stays for the ledger and its code stays reserved. */
  async withdrawVia(
    id: number,
    dto: RevisionBodyDto,
    actorUuid: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.viariaRepository.findVia(id);
    if (!existing) throw new NotFoundException('Vía', id);
    assertRevision(existing.updatedAt, dto.expectedRevision);

    const now = new Date();
    const ok = await this.viariaRepository.withdrawViaIfRevision(
      id,
      existing.updatedAt,
      now,
    );
    if (!ok) throw revisionConflict();

    await this.auditoriaService.log({
      actorUuid,
      action: 'via.retirar',
      target: `vía ${existing.code}`,
      dep: DEP,
      metadata: {
        before: viaSnapshot(existing),
        after: viaSnapshot({ ...existing, deletedAt: now }),
      },
    });
    return { success: true };
  }

  // ==================== ACTIVOS ====================

  private async toActivoEntities(
    rows: GobiernoActivo[],
  ): Promise<GobiernoActivoEntity[]> {
    const names = await this.peopleRepository.findUsernames(
      rows.map((r) => r.createdByUuid),
    );
    return rows.map((a) => ({
      id: a.id,
      type: a.type,
      segmentKey: a.segmentKey,
      positionPercent: a.positionPercent,
      direction: a.direction,
      state: a.state,
      signId: a.signId ?? null,
      revision: a.updatedAt.toISOString(),
      createdBy: toPersonRef(a.createdByUuid, names) as any,
      createdAt: a.createdAt,
    }));
  }

  async listActivos(
    query: ListActivosQueryDto,
  ): Promise<GobiernoActivoEntity[]> {
    return this.toActivoEntities(
      await this.viariaRepository.listActivos(query.segmentKey),
    );
  }

  async getActivo(id: number): Promise<GobiernoActivoEntity> {
    const a = await this.viariaRepository.findActivo(id);
    if (!a) throw new NotFoundException('Activo', id);
    const [entity] = await this.toActivoEntities([a]);
    return entity;
  }

  private async assertSign(signId: number | null | undefined): Promise<void> {
    if (signId === null || signId === undefined) return;
    if (!(await this.viariaRepository.signExists(signId))) {
      throw new NotFoundException('Cartel', signId);
    }
  }

  async createActivo(
    dto: CreateActivoDto,
    actorUuid: string,
  ): Promise<GobiernoActivoEntity> {
    await this.assertSign(dto.signId);
    const data = {
      type: dto.type,
      segmentKey: dto.segmentKey.trim(),
      positionPercent: dto.positionPercent,
      direction: dto.direction,
      state: dto.state ?? ('operativo' as const),
      signId: dto.signId ?? null,
    };
    const id = await this.viariaRepository.insertActivo(data, actorUuid);
    await this.auditoriaService.log({
      actorUuid,
      action: 'activo.crear',
      target: `activo ${data.type} en ${data.segmentKey}`,
      dep: DEP,
      metadata: { before: null, after: activoSnapshot(data) },
    });
    return this.getActivo(id);
  }

  async updateActivo(
    id: number,
    dto: UpdateActivoDto,
    actorUuid: string,
  ): Promise<GobiernoActivoEntity> {
    const existing = await this.viariaRepository.findActivo(id);
    if (!existing) throw new NotFoundException('Activo', id);
    assertRevision(existing.updatedAt, dto.expectedRevision);
    if (dto.signId !== undefined) await this.assertSign(dto.signId);

    const patch: ActivoWriteData = {};
    if (dto.type !== undefined) patch.type = dto.type;
    if (dto.segmentKey !== undefined) patch.segmentKey = dto.segmentKey.trim();
    if (dto.positionPercent !== undefined)
      patch.positionPercent = dto.positionPercent;
    if (dto.direction !== undefined) patch.direction = dto.direction;
    if (dto.state !== undefined) patch.state = dto.state;
    if (dto.signId !== undefined) patch.signId = dto.signId;

    const ok = await this.viariaRepository.updateActivoIfRevision(
      id,
      existing.updatedAt,
      patch,
      new Date(),
    );
    if (!ok) throw revisionConflict();

    await this.auditoriaService.log({
      actorUuid,
      action: 'activo.editar',
      target: `activo ${patch.type ?? existing.type} en ${patch.segmentKey ?? existing.segmentKey}`,
      dep: DEP,
      metadata: {
        before: activoSnapshot(existing),
        after: activoSnapshot({ ...existing, ...patch }),
      },
    });
    return this.getActivo(id);
  }

  /** Logical withdrawal of an asset: it leaves the inventory but stays in the ledger. */
  async withdrawActivo(
    id: number,
    dto: RevisionBodyDto,
    actorUuid: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.viariaRepository.findActivo(id);
    if (!existing) throw new NotFoundException('Activo', id);
    assertRevision(existing.updatedAt, dto.expectedRevision);

    const now = new Date();
    const ok = await this.viariaRepository.withdrawActivoIfRevision(
      id,
      existing.updatedAt,
      now,
    );
    if (!ok) throw revisionConflict();

    await this.auditoriaService.log({
      actorUuid,
      action: 'activo.retirar',
      target: `activo ${existing.type} en ${existing.segmentKey}`,
      dep: DEP,
      metadata: {
        before: activoSnapshot(existing),
        after: activoSnapshot({ ...existing, deletedAt: now }),
      },
    });
    return { success: true };
  }
}
