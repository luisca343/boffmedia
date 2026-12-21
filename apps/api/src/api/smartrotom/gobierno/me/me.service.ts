import { PoblacionRepository } from '../poblacion/poblacion.repository';
import { Injectable } from '@nestjs/common';
import type { AuthPrincipal } from '@api/_utils/decorators/current-user.decorator';
import {
  GOB_NEEDS,
  GOB_RULES,
  GobNeedKey,
  canDo,
  isGobAdmin,
  rankOf,
} from '../_shared/ranks';
import { TreasuryService } from '../_shared/treasury.service';
import { HaciendaRepository } from '../hacienda/hacienda.repository';
import { SeguridadRepository } from '../seguridad/seguridad.repository';
import { JusticiaRepository } from '../justicia/justicia.repository';
import {
  GobiernoMeActionEntity,
  GobiernoMeEntity,
  GobiernoTramiteMultaEntity,
  GobiernoTramitesEntity,
} from './entities/me.entity';

const LINK_WHY = 'Vincula tu cuenta de Minecraft.';
// One generous page: a citizen's own paperwork is never near this.
const OWN_LIMIT = 100;

// What the web needs to know about the caller in one read, so it never derives rank from roles
// or duplicates the rank table. Reads only; every number comes from existing repositories.
@Injectable()
export class MeService {
  constructor(
    private readonly treasuryService: TreasuryService,
    private readonly haciendaRepository: HaciendaRepository,
    private readonly seguridadRepository: SeguridadRepository,
    private readonly justiciaRepository: JusticiaRepository,
    private readonly population: PoblacionRepository,
  ) {}

  async me(user: AuthPrincipal): Promise<GobiernoMeEntity> {
    const uuid = user.mcUuid ?? null;
    const actions = {} as Record<string, GobiernoMeActionEntity>;
    for (const key of Object.keys(GOB_NEEDS) as GobNeedKey[]) {
      // No linked identity: the guard refuses every staff action, so show them all off.
      actions[key] = uuid
        ? canDo(user.roles, key)
        : { ok: false, why: LINK_WHY };
    }
    // The principal's username belongs to the website, not to the Minecraft skin.
    const [player, balance] = uuid
      ? await Promise.all([
          this.population.findUserByUuid(uuid),
          this.treasuryService.playerBalance(uuid),
        ])
      : ([null, 0] as const);
    return {
      uuid,
      username: player?.username ?? null,
      rank: rankOf(user.roles),
      isAdmin: isGobAdmin(user.roles),
      balance,
      actions,
    };
  }

  async tramites(user: AuthPrincipal): Promise<GobiernoTramitesEntity> {
    if (!user.mcUuid) {
      return { multas: [], denuncias: [], apelaciones: [], avisos: [] };
    }

    const [fines, reports, sightings] = await Promise.all([
      this.haciendaRepository.listMultas(1, OWN_LIMIT, {
        player: user.mcUuid,
      }),
      this.seguridadRepository.listDenuncias(1, OWN_LIMIT, {
        reporter: user.mcUuid,
      }),
      this.seguridadRepository.listAvisosByReporter(user.mcUuid, OWN_LIMIT),
    ]);

    const appeals = (
      await Promise.all(
        fines.items.map((m) =>
          this.justiciaRepository.findApelacionByMulta(m.id),
        ),
      )
    ).filter((a): a is NonNullable<typeof a> => !!a);
    const appealByFine = new Map(appeals.map((a) => [a.multaId, a]));
    const codeByFine = new Map(fines.items.map((m) => [m.id, m.code]));

    // Fines carry no issuer or linked report: the sanctioned person never learns who reported.
    const multas: GobiernoTramiteMultaEntity[] = fines.items.map((m) => {
      const appeal = appealByFine.get(m.id) ?? null;
      const eligibility = this.appealEligibility(m, !!appeal);
      return {
        id: m.id,
        code: m.code,
        amount: m.amount,
        status: m.status,
        reason: m.reason,
        createdAt: m.createdAt,
        paidAt: m.paidAt,
        expiresAt: m.expiresAt ?? null,
        article: m.article ?? null,
        // Derived like the fines list: unpaid, past due, no OPEN appeal. No due date, never overdue.
        overdue:
          m.status === 'pending' &&
          !!m.expiresAt &&
          m.expiresAt.getTime() < Date.now() &&
          !(appeal && ['pending', 'reviewing'].includes(appeal.status)),
        canAppeal: eligibility.ok,
        appealWhy: eligibility.why,
        appealId: appeal?.id ?? null,
      };
    });

    return {
      multas,
      denuncias: reports.items.map((d) => ({
        id: d.id,
        code: d.code,
        status: d.status,
        category: d.category,
        town: d.town,
        description: d.description,
        resolution: d.resolution,
        createdAt: d.createdAt,
        resolvedAt: d.resolvedAt,
      })),
      avisos: sightings.map(({ aviso: v, buscadoCode }) => ({
        id: v.id,
        code: v.code,
        buscadoCode,
        place: v.place,
        text: v.text,
        status: v.status,
        resolution: v.resolution,
        createdAt: v.createdAt,
        resolvedAt: v.status === 'pending' ? null : v.updatedAt,
      })),
      apelaciones: appeals.map((a) => ({
        id: a.id,
        code: a.code,
        multaId: a.multaId,
        multaCode: codeByFine.get(a.multaId) ?? '',
        status: a.status,
        grounds: a.grounds,
        decision: a.decision,
        createdAt: a.createdAt,
        resolvedAt: a.resolvedAt,
      })),
    };
  }

  // Mirrors JusticiaService.createApelacion's rules so the UI can lock «Apelar» with the reason.
  private appealEligibility(
    multa: { status: string; paidAt: Date | null },
    hasAppeal: boolean,
  ): { ok: boolean; why?: string } {
    if (multa.status === 'cancelled') {
      return { ok: false, why: 'Esta multa ya está anulada.' };
    }
    if (hasAppeal)
      return { ok: false, why: 'Esta multa ya tiene una apelación.' };
    if (multa.status === 'paid') {
      const limit = GOB_RULES.appealDays * 24 * 60 * 60 * 1000;
      const paidAt = multa.paidAt ? multa.paidAt.getTime() : 0;
      if (Date.now() - paidAt > limit) {
        return {
          ok: false,
          why: `Solo se puede apelar hasta ${GOB_RULES.appealDays} días después de pagar.`,
        };
      }
    }
    return { ok: true };
  }
}
