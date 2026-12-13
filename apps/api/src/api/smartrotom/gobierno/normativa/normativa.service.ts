import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { GobiernoNormativa } from '@/_db/schema/SmartRotomGobierno';
import { AuditoriaService } from '../_shared/auditoria.service';
import { NormativaRepository } from './normativa.repository';
import { CreateArticuloDto, UpdateArticuloDto } from './dto/normativa.dto';
import {
  GobiernoArticuloEntity,
  GobiernoNormativaEntity,
} from './entities/normativa.entity';

// «2.10» sorts after «2.9»: compare the parts as numbers, not as text.
function byArticleNumber(a: { number: string }, b: { number: string }): number {
  const [a1, a2 = '0'] = a.number.split('.');
  const [b1, b2 = '0'] = b.number.split('.');
  return Number(a1) - Number(b1) || Number(a2) - Number(b2);
}

const toArticulo = (r: GobiernoNormativa): GobiernoArticuloEntity => ({
  id: r.id,
  titleNumber: r.titleNumber,
  titleName: r.titleName,
  number: r.number,
  name: r.name,
  text: r.text,
  sanction: r.sanction ?? null,
  updatedAt: r.updatedAt,
});

const dupNumber = (number: string) =>
  new ConflictException({
    message: `Article ${number} already exists`,
    userMessage: `Ya existe el artículo ${number}.`,
  });

// The rules of the town. Anyone reads them; the Alcalde adds and edits articles. An article's
// number is its identity (fines cite it), so it is never changed after publishing.
@Injectable()
export class NormativaService {
  constructor(
    private readonly normativaRepository: NormativaRepository,
    private readonly auditoriaService: AuditoriaService,
  ) {}

  async list(): Promise<GobiernoNormativaEntity> {
    const rows = await this.normativaRepository.list();
    const titles = new Map<number, GobiernoNormativaEntity['titles'][number]>();
    for (const r of rows) {
      let t = titles.get(r.titleNumber);
      if (!t) {
        t = { number: r.titleNumber, name: r.titleName, articles: [] };
        titles.set(r.titleNumber, t);
      }
      t.articles.push(toArticulo(r));
    }
    const ordered = [...titles.values()].sort((a, b) => a.number - b.number);
    for (const t of ordered) t.articles.sort(byArticleNumber);
    return { titles: ordered, articleCount: rows.length };
  }

  async create(
    dto: CreateArticuloDto,
    officerUuid: string,
  ): Promise<GobiernoArticuloEntity> {
    if (await this.normativaRepository.findByNumber(dto.number)) {
      throw dupNumber(dto.number);
    }
    // A title is its number plus the name its first article gave it; later articles must agree.
    const stored = await this.normativaRepository.findTitleName(
      dto.titleNumber,
    );
    let titleName = stored ?? dto.titleName;
    if (!titleName) {
      throw new BadRequestException({
        message: `Title ${dto.titleNumber} is new and needs a name`,
        userMessage: 'El título es nuevo: escribe su nombre.',
      });
    }
    if (stored && dto.titleName && dto.titleName !== stored) {
      throw new BadRequestException({
        message: `Title ${dto.titleNumber} is already named "${stored}"`,
        userMessage: `El título ${dto.titleNumber} ya se llama «${stored}».`,
      });
    }
    titleName = titleName.trim();

    let row: GobiernoNormativa;
    try {
      row = await this.normativaRepository.create({
        titleNumber: dto.titleNumber,
        titleName,
        number: dto.number,
        name: dto.name,
        text: dto.text,
        sanction: dto.sanction?.trim() || null,
      });
    } catch (err) {
      // Two Alcaldes adding the same number at once: the UNIQUE index decides.
      const code = (err as { code?: string; cause?: { code?: string } })?.code;
      const causeCode = (err as { cause?: { code?: string } })?.cause?.code;
      if (code === 'ER_DUP_ENTRY' || causeCode === 'ER_DUP_ENTRY') {
        throw dupNumber(dto.number);
      }
      throw err;
    }
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'create',
      target: `normativa art. ${row.number}`,
      dep: 'gobierno',
    });
    return toArticulo(row);
  }

  async update(
    id: number,
    dto: UpdateArticuloDto,
    officerUuid: string,
  ): Promise<GobiernoArticuloEntity> {
    const existing = await this.normativaRepository.findById(id);
    if (!existing) {
      throw new NotFoundException({
        message: `Article ${id} not found`,
        userMessage: 'No se encontró el artículo.',
      });
    }
    const row = await this.normativaRepository.update(id, {
      name: dto.name,
      text: dto.text,
      sanction:
        dto.sanction === undefined ? undefined : dto.sanction?.trim() || null,
    });
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'update',
      target: `normativa art. ${existing.number}`,
      dep: 'gobierno',
    });
    return toArticulo(row as GobiernoNormativa);
  }
}
