import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ActorContext, assertActsAsSelfStrict } from '@api/_utils/auth/actor';
import { Logger } from 'nestjs-pino';
import { WingullFacadeService } from '../../wingull/wingull.facade.service';
import { PeopleRepository } from '../_shared/people.repository';
import { AuditoriaService } from '../_shared/auditoria.service';
import { officerOf } from '../_shared/ranks';
import { toPersonRef } from '../_shared/entities/person-ref.entity';
import { UrbanismoRepository } from '../urbanismo/urbanismo.repository';
import { labelFromRegionId } from '../urbanismo/urbanismo.service';
import { EventosRepository } from './eventos.repository';
import {
  CreateEventoDto,
  EventoWeightsDto,
  UpdateEventoDto,
  ListEventosQueryDto,
  CreateObraDto,
  UpdateObraDto,
  VoteObraDto,
  CreateEspecieDto,
  UpdateEspecieDto,
  RegisterCapturaDto,
} from './dto/eventos.dto';
import {
  GobiernoEventoEntity,
  GobiernoEventoObraEntity,
  GobiernoEventoObraListEntity,
  GobiernoEventoEspecieEntity,
  GobiernoEventoEspecieListEntity,
  GobiernoEventoCapturaEntity,
  GobiernoEventoCapturasResponseEntity,
} from './entities/eventos.entity';

const WEIGHTS_TOTAL = 100;

// The hunt's five scoring weights are percentages: any other sum is refused and the sum shown.
function assertWeightsSum(weights?: EventoWeightsDto | null): void {
  if (!weights) return;
  const sum =
    weights.tamano +
    weights.ivs +
    weights.shiny +
    weights.nivel +
    weights.especie;
  if (sum !== WEIGHTS_TOTAL) {
    throw new BadRequestException({
      message: `Weights must sum ${WEIGHTS_TOTAL}, got ${sum}`,
      userMessage: `Los pesos deben sumar ${WEIGHTS_TOTAL}; ahora suman ${sum}.`,
    });
  }
}

// A closed event is final: no obras or species can be added or removed once it closed.
function assertNotClosed(evento: { code: string; status: string }): void {
  if (evento.status === 'closed') {
    throw new ConflictException({
      message: `Evento ${evento.code} is closed`,
      userMessage: 'Un evento cerrado no se puede modificar ni reabrir.',
    });
  }
}

// Valoración window: it can only close after it opens.
function assertRatingWindow(
  opens?: string | Date | null,
  closes?: string | Date | null,
): void {
  if (!opens || !closes) return;
  if (new Date(closes).getTime() <= new Date(opens).getTime()) {
    throw new BadRequestException({
      message: 'ratingClosesAt must be after ratingOpensAt',
      userMessage: 'La valoración debe cerrar después de abrir.',
    });
  }
}

@Injectable()
export class EventosService {
  constructor(
    private readonly logger: Logger,
    private readonly eventosRepository: EventosRepository,
    private readonly peopleRepository: PeopleRepository,
    private readonly auditoriaService: AuditoriaService,
    private readonly wingullFacadeService: WingullFacadeService,
    private readonly urbanismoRepository: UrbanismoRepository,
  ) {}

  // ==================== EVENTOS ====================

  private async toEventoEntity(
    e: NonNullable<Awaited<ReturnType<EventosRepository['findEvento']>>>,
    names: Map<string, string>,
  ): Promise<GobiernoEventoEntity> {
    return {
      ...e,
      weights: e.weights as GobiernoEventoEntity['weights'],
      createdBy: toPersonRef(e.createdByUuid, names) as any,
    };
  }

  async listEventos(
    query: ListEventosQueryDto,
  ): Promise<GobiernoEventoEntity[]> {
    const rows = await this.eventosRepository.listEventos(query);
    const names = await this.peopleRepository.findUsernames(
      rows.map((e) => e.createdByUuid),
    );
    return Promise.all(rows.map((e) => this.toEventoEntity(e, names)));
  }

  async getEvento(id: number): Promise<GobiernoEventoEntity> {
    const e = await this.eventosRepository.findEvento(id);
    if (!e) throw new NotFoundException(`Evento ${id} not found`);
    const names = await this.peopleRepository.findUsernames([e.createdByUuid]);
    return this.toEventoEntity(e, names);
  }

  async createEvento(
    dto: CreateEventoDto,
    officerUuid: string,
  ): Promise<GobiernoEventoEntity> {
    const creator = officerOf(officerUuid, dto.createdBy);
    assertWeightsSum(dto.weights);
    assertRatingWindow(dto.ratingOpensAt, dto.ratingClosesAt);
    const e = await this.eventosRepository.createEvento({
      ...dto,
      createdBy: creator,
    });
    await this.auditoriaService.log({
      actorUuid: creator,
      action: 'create',
      target: `evento ${e.code} (${e.type})`,
      dep: 'eventos',
    });
    return this.getEvento(e.id);
  }

  async updateEvento(
    id: number,
    dto: UpdateEventoDto,
    officerUuid: string,
  ): Promise<GobiernoEventoEntity> {
    const existing = await this.eventosRepository.findEvento(id);
    if (!existing) throw new NotFoundException(`Evento ${id} not found`);
    // A closed event is final: no reopening and no edits after the result was published.
    if (existing.status === 'closed') {
      throw new ConflictException({
        message: `Evento ${existing.code} is closed`,
        userMessage: 'Un evento cerrado no se puede modificar ni reabrir.',
      });
    }
    assertWeightsSum(dto.weights);
    assertRatingWindow(
      dto.ratingOpensAt ?? existing.ratingOpensAt,
      dto.ratingClosesAt ?? existing.ratingClosesAt,
    );

    const closing = dto.status === 'closed';
    const winnerTown =
      closing && existing.type === 'construccion'
        ? await this.computeWinnerTown(id)
        : undefined;

    await this.eventosRepository.updateEvento(id, {
      title: dto.title,
      brief: dto.brief,
      prize: dto.prize,
      crew: dto.crew,
      buildClosedAt: dto.buildClosedAt,
      ratingOpensAt: dto.ratingOpensAt,
      ratingClosesAt: dto.ratingClosesAt,
      winnerTown,
      zone: dto.zone,
      coordsX: dto.coordsX,
      coordsZ: dto.coordsZ,
      radius: dto.radius,
      opensAt: dto.opensAt,
      closesAt: dto.closesAt,
      rules: dto.rules,
      weights: dto.weights,
      status: dto.status,
    });

    let target = `evento ${existing.code}`;
    if (closing) {
      target += winnerTown ? ` · ganador: ${winnerTown}` : ' · sin ganador';
    } else if (dto.ratingOpensAt || dto.ratingClosesAt) {
      target += ' · ventana de valoración';
    } else if (dto.weights) {
      target += ' · pesos';
    } else if (dto.status) {
      target += ` · ${dto.status}`;
    }
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: closing ? 'close' : 'update',
      target,
      dep: 'eventos',
    });
    return this.getEvento(id);
  }

  // Best town = highest average of its obras' overall score (mean of the three criteria averaged
  // over the votes). Obras without votes do not compete; ties go to the town with more votes.
  // No votes at all means no winner.
  private async computeWinnerTown(
    eventoId: number,
  ): Promise<string | undefined> {
    const { items } = await this.eventosRepository.listObras(eventoId, 1, 1000);
    const aggregates = await this.eventosRepository.getVoteAggregates(
      items.map((o) => o.id),
    );
    const towns = new Map<
      string,
      { total: number; obras: number; votes: number }
    >();
    for (const o of items) {
      const agg = aggregates.get(o.id);
      if (!agg || agg.votes === 0) continue;
      const score = (agg.diseno + agg.ambicion + agg.fidelidad) / 3;
      const t = towns.get(o.town) ?? { total: 0, obras: 0, votes: 0 };
      t.total += score;
      t.obras += 1;
      t.votes += agg.votes;
      towns.set(o.town, t);
    }
    let best: { town: string; avg: number; votes: number } | undefined;
    for (const [town, t] of towns) {
      const avg = t.total / t.obras;
      if (
        !best ||
        avg > best.avg ||
        (avg === best.avg && t.votes > best.votes)
      ) {
        best = { town, avg, votes: t.votes };
      }
    }
    return best?.town;
  }

  async deleteEvento(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.eventosRepository.findEvento(id);
    if (!existing) throw new NotFoundException(`Evento ${id} not found`);
    await this.eventosRepository.deleteEvento(id);
    await this.auditoriaService.log({
      actorUuid: officerOf(officerUuid, claimedActor),
      action: 'delete',
      target: `evento ${existing.code}`,
      dep: 'eventos',
    });
    return { success: true };
  }

  // ==================== OBRAS ====================

  private async toObraEntity(
    o: NonNullable<Awaited<ReturnType<EventosRepository['findObra']>>>,
    names: Map<string, string>,
    aggregate?: {
      diseno: number;
      ambicion: number;
      fidelidad: number;
      votes: number;
    },
  ): Promise<GobiernoEventoObraEntity> {
    const builders = ((o.builders as string[] | null) ?? []).map(
      (uuid) => toPersonRef(uuid, names) as any,
    );
    return {
      id: o.id,
      eventoId: o.eventoId,
      town: o.town,
      buildName: o.buildName,
      description: o.description,
      builders,
      createdAt: o.createdAt,
      diseno: aggregate ? Math.round(aggregate.diseno * 10) / 10 : 0,
      ambicion: aggregate ? Math.round(aggregate.ambicion * 10) / 10 : 0,
      fidelidad: aggregate ? Math.round(aggregate.fidelidad * 10) / 10 : 0,
      votes: aggregate?.votes ?? 0,
    };
  }

  async listObras(
    eventoId: number,
    page: number,
    limit: number,
  ): Promise<GobiernoEventoObraListEntity> {
    const { items, total } = await this.eventosRepository.listObras(
      eventoId,
      page,
      limit,
    );
    const aggregates = await this.eventosRepository.getVoteAggregates(
      items.map((o) => o.id),
    );
    const names = await this.peopleRepository.findUsernames(
      items.flatMap((o) => (o.builders as string[] | null) ?? []),
    );
    return {
      items: await Promise.all(
        items.map((o) => this.toObraEntity(o, names, aggregates.get(o.id))),
      ),
      total,
      page,
      pageSize: limit,
    };
  }

  async getObra(id: number): Promise<GobiernoEventoObraEntity> {
    const o = await this.eventosRepository.findObra(id);
    if (!o) throw new NotFoundException(`Obra ${id} not found`);
    const aggregates = await this.eventosRepository.getVoteAggregates([id]);
    const names = await this.peopleRepository.findUsernames(
      (o.builders as string[] | null) ?? [],
    );
    return this.toObraEntity(o, names, aggregates.get(id));
  }

  async createObra(
    eventoId: number,
    dto: CreateObraDto,
    officerUuid: string,
  ): Promise<GobiernoEventoObraEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const evento = await this.eventosRepository.findEvento(eventoId);
    if (!evento) throw new NotFoundException(`Evento ${eventoId} not found`);
    if (evento.type !== 'construccion') {
      throw new BadRequestException(
        `Evento ${evento.code} is not a construcción event`,
      );
    }
    assertNotClosed(evento);

    const o = await this.eventosRepository.createObra(eventoId, dto);
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'create',
      target: `obra "${o.buildName}" (evento ${evento.code})`,
      dep: 'eventos',
    });
    return this.getObra(o.id);
  }

  async updateObra(
    id: number,
    dto: UpdateObraDto,
    officerUuid: string,
  ): Promise<GobiernoEventoObraEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const existing = await this.eventosRepository.findObra(id);
    if (!existing) throw new NotFoundException(`Obra ${id} not found`);
    await this.eventosRepository.updateObra(id, {
      town: dto.town,
      buildName: dto.buildName,
      description: dto.description,
      builders: dto.builders,
    });
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'update',
      target: `obra "${existing.buildName}"`,
      dep: 'eventos',
    });
    return this.getObra(id);
  }

  async deleteObra(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.eventosRepository.findObra(id);
    if (!existing) throw new NotFoundException(`Obra ${id} not found`);
    await this.eventosRepository.deleteObra(id);
    await this.auditoriaService.log({
      actorUuid: officerOf(officerUuid, claimedActor),
      action: 'delete',
      target: `obra "${existing.buildName}"`,
      dep: 'eventos',
    });
    return { success: true };
  }

  // A vote counts only while the evento is a construcción in its rating window, and never from a
  // builder's own town (a player who owns a plot there).
  private async assertCanRate(
    obra: { eventoId: number; town: string; buildName: string },
    voterUuid: string,
  ): Promise<void> {
    const evento = await this.eventosRepository.findEvento(obra.eventoId);
    if (!evento)
      throw new NotFoundException(`Evento ${obra.eventoId} not found`);
    const now = Date.now();
    const opens = evento.ratingOpensAt?.getTime();
    const closes = evento.ratingClosesAt?.getTime();
    // Events have no 'rating' status: valoración is open exactly between ratingOpensAt and
    // ratingClosesAt (Publicar «Abrir valoración» sets them). Never opened means closed.
    const open =
      evento.type === 'construccion' &&
      evento.status !== 'closed' &&
      opens !== undefined &&
      now >= opens &&
      (closes === undefined || now <= closes);
    if (!open) {
      throw new BadRequestException({
        message: `Evento ${evento.code} is not open for ratings`,
        userMessage: 'Las valoraciones de este evento no están abiertas.',
      });
    }

    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const regions =
      await this.wingullFacadeService.getPlayersOwnedRegions(voterUuid);
    for (const r of regions) {
      const meta = await this.urbanismoRepository.findParcelaByRegion(
        r.regionId,
      );
      const town = meta?.town ?? labelFromRegionId(r.regionId).town;
      if (norm(town) === norm(obra.town)) {
        throw new ForbiddenException({
          message: 'Voters cannot rate a build from their own town',
          userMessage: 'No puedes valorar obras de tu propio pueblo.',
        });
      }
    }
  }

  async voteObra(
    id: number,
    dto: VoteObraDto,
    actor?: ActorContext,
  ): Promise<GobiernoEventoObraEntity> {
    assertActsAsSelfStrict(dto.voterUuid, actor);
    const existing = await this.eventosRepository.findObra(id);
    if (!existing) throw new NotFoundException(`Obra ${id} not found`);
    await this.assertCanRate(existing, dto.voterUuid);
    await this.eventosRepository.voteObra(
      id,
      dto.voterUuid,
      dto.diseno,
      dto.ambicion,
      dto.fidelidad,
    );
    await this.auditoriaService.log({
      actorUuid: dto.voterUuid,
      action: 'update',
      target: `voto en obra "${existing.buildName}"`,
      dep: 'eventos',
    });
    return this.getObra(id);
  }

  // ==================== ESPECIES ====================

  private toEspecieEntity(e: {
    id: number;
    eventoId: number;
    name: string;
    rarity: string;
    rarityPts: number;
    spawnPct: string;
    shinyPct: string;
    lvlMin: number;
    lvlMax: number;
  }): GobiernoEventoEspecieEntity {
    return {
      id: e.id,
      eventoId: e.eventoId,
      name: e.name,
      rarity: e.rarity,
      rarityPts: e.rarityPts,
      spawnPct: Number(e.spawnPct),
      shinyPct: Number(e.shinyPct),
      lvlMin: e.lvlMin,
      lvlMax: e.lvlMax,
    };
  }

  async listEspecies(
    eventoId: number,
    page: number,
    limit: number,
  ): Promise<GobiernoEventoEspecieListEntity> {
    const { items, total } = await this.eventosRepository.listEspecies(
      eventoId,
      page,
      limit,
    );
    return {
      items: items.map((e) => this.toEspecieEntity(e)),
      total,
      page,
      pageSize: limit,
    };
  }

  async createEspecie(
    eventoId: number,
    dto: CreateEspecieDto,
    officerUuid: string,
  ): Promise<GobiernoEventoEspecieEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const evento = await this.eventosRepository.findEvento(eventoId);
    if (!evento) throw new NotFoundException(`Evento ${eventoId} not found`);
    if (evento.type !== 'caza') {
      throw new BadRequestException(
        `Evento ${evento.code} is not a caza event`,
      );
    }
    assertNotClosed(evento);

    const e = await this.eventosRepository.createEspecie(eventoId, dto);
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'create',
      target: `especie "${e.name}" (evento ${evento.code})`,
      dep: 'eventos',
    });
    return this.toEspecieEntity(e);
  }

  async updateEspecie(
    id: number,
    dto: UpdateEspecieDto,
    officerUuid: string,
  ): Promise<GobiernoEventoEspecieEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const existing = await this.eventosRepository.findEspecie(id);
    if (!existing) throw new NotFoundException(`Especie ${id} not found`);
    const e = await this.eventosRepository.updateEspecie(id, {
      name: dto.name,
      rarity: dto.rarity,
      rarityPts: dto.rarityPts,
      spawnPct: dto.spawnPct === undefined ? undefined : String(dto.spawnPct),
      shinyPct: dto.shinyPct === undefined ? undefined : String(dto.shinyPct),
      lvlMin: dto.lvlMin,
      lvlMax: dto.lvlMax,
    });
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'update',
      target: `especie "${existing.name}"`,
      dep: 'eventos',
    });
    return this.toEspecieEntity(e as NonNullable<typeof e>);
  }

  async deleteEspecie(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.eventosRepository.findEspecie(id);
    if (!existing) throw new NotFoundException(`Especie ${id} not found`);
    const evento = await this.eventosRepository.findEvento(existing.eventoId);
    if (evento) assertNotClosed(evento);
    await this.eventosRepository.deleteEspecie(id);
    await this.auditoriaService.log({
      actorUuid: officerOf(officerUuid, claimedActor),
      action: 'delete',
      target: `especie "${existing.name}"`,
      dep: 'eventos',
    });
    return { success: true };
  }

  // ==================== CAPTURAS ====================

  private async toCapturaEntity(
    c: NonNullable<Awaited<ReturnType<EventosRepository['findCaptura']>>>,
    names: Map<string, string>,
  ): Promise<GobiernoEventoCapturaEntity> {
    return {
      id: c.id,
      eventoId: c.eventoId,
      player: toPersonRef(c.uuid, names) as any,
      species: c.species,
      level: c.level,
      ivsTotal: c.ivsTotal,
      shiny: c.shiny === 1,
      size: c.size === null ? null : Number(c.size),
      score: c.score,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }

  // The public scoring weights {tamano, ivs, shiny, nivel, especie} are coefficients: a
  // weighted sum over species rarity, size, IVs, level and a flat shiny bonus. Only the key
  // names are fixed externally, so the curve below is this codebase's own interpretation —
  // change it here and every event rescores.
  private computeScore(
    dto: RegisterCapturaDto,
    weights: Record<string, number> | null,
    rarityPts: number,
  ): number {
    const w = weights ?? {};
    const score =
      rarityPts * (w.especie ?? 1) +
      dto.level * (w.nivel ?? 1) +
      dto.ivsTotal * (w.ivs ?? 1) +
      (dto.size ?? 0) * (w.tamano ?? 1) +
      (dto.shiny ? (w.shiny ?? 0) : 0);
    return Math.round(score);
  }

  async registerCaptura(
    eventoId: number,
    dto: RegisterCapturaDto,
    actor?: ActorContext,
  ): Promise<GobiernoEventoCapturaEntity> {
    assertActsAsSelfStrict(dto.uuid, actor);
    const evento = await this.eventosRepository.findEvento(eventoId);
    if (!evento) throw new NotFoundException(`Evento ${eventoId} not found`);
    if (evento.type !== 'caza') {
      throw new BadRequestException(
        `Evento ${evento.code} is not a caza event`,
      );
    }
    if (evento.status !== 'live') {
      throw new BadRequestException(`Evento ${evento.code} is not live`);
    }

    const especies =
      await this.eventosRepository.findEspeciesByEvento(eventoId);
    const especie = especies.find(
      (e) => e.name.toLowerCase() === dto.species.toLowerCase(),
    );
    const rarityPts = especie?.rarityPts ?? 0;
    const score = this.computeScore(
      dto,
      evento.weights as Record<string, number> | null,
      rarityPts,
    );

    // A player keeps their BEST capture: a re-send that does not score higher changes nothing.
    // The reply is the stored row, so a score equal to the sender's previous one means «kept».
    const previous = await this.eventosRepository.findCaptura(
      eventoId,
      dto.uuid,
    );
    if (previous && score <= previous.score) {
      const keptNames = await this.peopleRepository.findUsernames([
        previous.uuid,
      ]);
      return this.toCapturaEntity(previous, keptNames);
    }

    const c = await this.eventosRepository.upsertCaptura(eventoId, dto.uuid, {
      species: dto.species,
      level: dto.level,
      ivsTotal: dto.ivsTotal,
      shiny: dto.shiny ? 1 : 0,
      size: dto.size === undefined ? undefined : String(dto.size),
      score,
    });

    await this.auditoriaService.log({
      actorUuid: dto.uuid,
      action: 'update',
      target: `captura en evento ${evento.code}`,
      dep: 'eventos',
      source: 'actividad',
    });

    const names = await this.peopleRepository.findUsernames([c.uuid]);
    return this.toCapturaEntity(c, names);
  }

  async getOwnCaptura(
    eventoId: number,
    uuid: string,
  ): Promise<GobiernoEventoCapturaEntity | null> {
    const c = await this.eventosRepository.findCaptura(eventoId, uuid);
    if (!c) return null;
    const names = await this.peopleRepository.findUsernames([c.uuid]);
    return this.toCapturaEntity(c, names);
  }

  async listCapturas(
    eventoId: number,
    page: number,
    limit: number,
  ): Promise<GobiernoEventoCapturasResponseEntity> {
    const evento = await this.eventosRepository.findEvento(eventoId);
    if (!evento) throw new NotFoundException(`Evento ${eventoId} not found`);

    if (evento.status !== 'closed') {
      const count = await this.eventosRepository.countCapturas(eventoId);
      return { blind: true, participants: count, capturasRegistradas: count };
    }

    const { items, total } = await this.eventosRepository.listCapturas(
      eventoId,
      page,
      limit,
    );
    const names = await this.peopleRepository.findUsernames(
      items.map((c) => c.uuid),
    );
    return {
      blind: false,
      items: await Promise.all(
        items.map((c) => this.toCapturaEntity(c, names)),
      ),
      total,
      page,
      pageSize: limit,
    };
  }
}
