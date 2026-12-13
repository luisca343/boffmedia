import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import type { AuthPrincipal } from '@api/_utils/decorators/current-user.decorator';
import { GobiernoConsulta } from '@/_db/schema/SmartRotomGobierno';
import { AuditoriaService } from '../_shared/auditoria.service';
import { PeopleRepository } from '../_shared/people.repository';
import { toPersonRef } from '../_shared/entities/person-ref.entity';
import { GOB_NEEDS, rankOf } from '../_shared/ranks';
import { ConsultasRepository } from './consultas.repository';
import { CreateConsultaDto, VoteConsultaDto } from './dto/consultas.dto';
import { GobiernoConsultaEntity } from './entities/consultas.entity';

const notFound = (id: number) =>
  new NotFoundException({
    message: `Consulta ${id} not found`,
    userMessage: 'No se encontró la consulta.',
  });

// Closed early by the Alcalde, or past its close time.
const isClosed = (c: GobiernoConsulta, now = new Date()) =>
  c.status === 'closed' || c.expiresAt.getTime() <= now.getTime();

// Consultas: the Alcalde asks, citizens answer once and may change their answer until it closes.
// Counts are aggregates; a vote is never attributed to a name, to anyone.
@Injectable()
export class ConsultasService {
  constructor(
    private readonly consultasRepository: ConsultasRepository,
    private readonly peopleRepository: PeopleRepository,
    private readonly auditoriaService: AuditoriaService,
  ) {}

  /**
   * Counts are withheld from someone who has not voted while the consulta is open, so the tally
   * cannot sway the vote (U9). Staff (rank >= 1) and anyone once it closed see them.
   */
  private async toEntities(
    rows: GobiernoConsulta[],
    viewer?: AuthPrincipal,
  ): Promise<GobiernoConsultaEntity[]> {
    const ids = rows.map((r) => r.id);
    const [counts, mine, names] = await Promise.all([
      this.consultasRepository.countVotes(ids),
      viewer?.mcUuid
        ? this.consultasRepository.votesOf(viewer.mcUuid, ids)
        : Promise.resolve(new Map<number, number>()),
      this.peopleRepository.findUsernames(rows.map((r) => r.createdByUuid)),
    ]);
    const staff = rankOf(viewer?.roles) >= GOB_NEEDS.ver;
    const now = new Date();

    return rows.map((c) => {
      const closed = isClosed(c, now);
      const myVote = mine.get(c.id) ?? null;
      const visible = staff || closed || myVote !== null;
      const per = counts.get(c.id) ?? new Map<number, number>();
      const options = c.options.map((label, index) => ({
        index,
        label,
        votes: visible ? (per.get(index) ?? 0) : null,
      }));
      return {
        id: c.id,
        code: c.code,
        question: c.question,
        context: c.context,
        status: closed ? 'closed' : 'open',
        expiresAt: c.expiresAt,
        createdBy: toPersonRef(c.createdByUuid, names) as any,
        createdAt: c.createdAt,
        options,
        resultsVisible: visible,
        totalVotes: visible
          ? options.reduce((n, o) => n + (o.votes ?? 0), 0)
          : null,
        myVote,
      };
    });
  }

  async list(viewer?: AuthPrincipal): Promise<GobiernoConsultaEntity[]> {
    return this.toEntities(await this.consultasRepository.list(), viewer);
  }

  async get(
    id: number,
    viewer?: AuthPrincipal,
  ): Promise<GobiernoConsultaEntity> {
    const c = await this.consultasRepository.find(id);
    if (!c) throw notFound(id);
    return (await this.toEntities([c], viewer))[0];
  }

  async create(
    dto: CreateConsultaDto,
    officerUuid: string,
  ): Promise<GobiernoConsultaEntity> {
    const keys = dto.options.map((o) => o.toLowerCase());
    if (new Set(keys).size !== keys.length) {
      throw new BadRequestException({
        message: 'Consulta options must be distinct',
        userMessage: 'Las tres opciones deben ser distintas.',
      });
    }
    const expiresAt = new Date(dto.expiresAt);
    if (expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException({
        message: 'Consulta close time must be in the future',
        userMessage: 'La hora de cierre debe ser futura.',
      });
    }
    const c = await this.consultasRepository.create({
      question: dto.question,
      context: dto.context,
      options: dto.options,
      expiresAt,
      createdByUuid: officerUuid,
    });
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'create',
      target: `consulta ${c.code}`,
      dep: 'gobierno',
    });
    return this.get(c.id);
  }

  /** Closing early publishes the result: counts show to everyone from then on. */
  async close(
    id: number,
    officerUuid: string,
  ): Promise<GobiernoConsultaEntity> {
    const c = await this.consultasRepository.find(id);
    if (!c) throw notFound(id);
    if (isClosed(c)) {
      throw new ConflictException({
        message: `Consulta ${c.code} is already closed`,
        userMessage: 'La consulta ya está cerrada.',
      });
    }
    if (!(await this.consultasRepository.close(id))) {
      throw new ConflictException({
        message: `Consulta ${c.code} is already closed`,
        userMessage: 'La consulta ya está cerrada.',
      });
    }
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'close',
      target: `consulta ${c.code}`,
      dep: 'gobierno',
    });
    return this.get(id);
  }

  /** One vote per citizen: choosing again replaces the choice; choosing the same one is a 400. */
  async vote(
    id: number,
    dto: VoteConsultaDto,
    voter: string,
    viewer: AuthPrincipal,
  ): Promise<GobiernoConsultaEntity> {
    const c = await this.consultasRepository.find(id);
    if (!c) throw notFound(id);
    if (isClosed(c)) {
      throw new BadRequestException({
        message: `Consulta ${c.code} is closed`,
        userMessage: 'Esta consulta ya está cerrada.',
      });
    }
    if (dto.choice < 0 || dto.choice >= c.options.length) {
      throw new BadRequestException({
        message: `Option ${dto.choice} does not exist`,
        userMessage: 'Esa opción no existe.',
      });
    }
    const previous = (await this.consultasRepository.votesOf(voter, [id])).get(
      id,
    );
    if (previous === dto.choice) {
      throw new BadRequestException({
        message: 'Already voted for this option',
        userMessage: 'Ya has votado esta opción.',
      });
    }
    await this.consultasRepository.upsertVote(id, voter, dto.choice);
    // No audit row: who voted what is never written anywhere but the vote itself.
    return this.get(id, { ...viewer, mcUuid: voter });
  }
}
