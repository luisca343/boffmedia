import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NoteCaptureSource } from '@/_db/schema/SmartRotomDocuments';
import { NOTE_CAPTURES_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import {
  INoteCapturesRepository,
  NoteCaptureRow,
} from '../repositories/interfaces/note-captures.repository.interface';
import { DocumentService } from './document.service';
import { NoteService } from './note.service';

/** A note title is a single short line; the full text stays in the body. */
const MAX_TITLE_CHARS = 80;
/** Note colour type 0 = the default marker, as 'Crear nota' uses. */
const DEFAULT_NOTE_TYPE = 0;

export interface CreateCaptureRequest {
  text: string;
  source?: NoteCaptureSource;
  x?: number;
  y?: number;
  z?: number;
  dimension?: string;
}

const escapeHtml = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** First non-empty line, whitespace collapsed, cut to a title length. */
export function titleFromCapture(text: string): string {
  const line =
    text
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .find((l) => l.length > 0) ?? '';
  if (line.length <= MAX_TITLE_CHARS) return line;
  return `${line.slice(0, MAX_TITLE_CHARS - 1).trimEnd()}…`;
}

/** The capture text as escaped HTML: one paragraph, newlines as <br>. */
function textToHtml(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => escapeHtml(l.trimEnd()));
  return `<p>${lines.join('<br>')}</p>`;
}

/** 'Ubicación: x, y, z (dimension)' as a paragraph, or '' for a web capture. */
function locationToHtml(c: NoteCaptureRow): string {
  if (c.x === null || c.y === null || c.z === null) return '';
  const dim = c.dimension ? ` (${escapeHtml(c.dimension)})` : '';
  return `<p>Ubicación: ${c.x}, ${c.y}, ${c.z}${dim}</p>`;
}

@Injectable()
export class NoteCaptureService {
  constructor(
    @Inject(NOTE_CAPTURES_REPOSITORY_TOKEN)
    private readonly repo: INoteCapturesRepository,
    private readonly documentService: DocumentService,
    private readonly noteService: NoteService,
  ) {}

  list(uuid: string): Promise<NoteCaptureRow[]> {
    return this.repo.findByUser(uuid);
  }

  async create(
    uuid: string,
    request: CreateCaptureRequest,
  ): Promise<NoteCaptureRow> {
    const text = request.text?.trim();
    if (!text) {
      throw new BadRequestException('La captura esta vacia');
    }
    if (text.length > 2000) {
      throw new BadRequestException('La captura es demasiado larga');
    }
    const source: NoteCaptureSource = request.source ?? 'web';
    let x: number | null = null;
    let y: number | null = null;
    let z: number | null = null;
    let dimension: string | null = null;
    if (source === 'juego') {
      const given = [request.x, request.y, request.z].filter(
        (v) => v !== undefined && v !== null,
      ).length;
      if (given !== 0 && given !== 3) {
        throw new BadRequestException(
          'La ubicacion necesita x, y y z a la vez',
        );
      }
      if (given === 3) {
        x = request.x as number;
        y = request.y as number;
        z = request.z as number;
        dimension = request.dimension ?? null;
      }
    }
    // A web capture never carries a place, whatever the body says.
    const { insertId } = await this.repo.create({
      uuid,
      text,
      source,
      x,
      y,
      z,
      dimension,
    });
    return this.requireOwned(insertId, uuid);
  }

  async remove(id: number, uuid: string): Promise<{ success: boolean }> {
    const affected = await this.repo.delete(id, uuid);
    if (affected === 0) throw new NotFoundException('Captura no encontrada');
    return { success: true };
  }

  /**
   * Turns a capture into a new note owned by the caller, then removes it. The
   * note is written first: if that fails the capture is untouched.
   */
  async convertToNote(
    id: number,
    uuid: string,
  ): Promise<{ id: number; success: boolean }> {
    const capture = await this.requireOwned(id, uuid);
    const title = titleFromCapture(capture.text);
    const document = await this.documentService.createDocument({
      title,
      content: `<h1>${escapeHtml(title)}</h1>${textToHtml(capture.text)}${locationToHtml(capture)}`,
      type: DEFAULT_NOTE_TYPE,
    });
    await this.noteService.addNoteToUser(document.id, uuid, 'owner');
    await this.repo.delete(id, uuid);
    return { id: document.id, success: true };
  }

  /**
   * Appends a capture to the end of a note the caller can EDIT, then removes
   * it. It goes through the normal save path (role check, sanitiser, size cap,
   * revision bump, automatic version) with the revision read here as the base,
   * so a save that lands in between answers 409 and the capture stays.
   */
  async appendToNote(
    id: number,
    uuid: string,
    documentId: number,
  ): Promise<{ documentId: number; success: boolean }> {
    const capture = await this.requireOwned(id, uuid);
    const note = await this.documentService.getDocumentById(documentId, uuid);
    if (note.deletedAt) {
      throw new NotFoundException('Nota no encontrada');
    }
    const content = `${note.content ?? ''}${textToHtml(capture.text)}${locationToHtml(capture)}`;
    await this.documentService.updateDocument(documentId, uuid, {
      content,
      baseRevision: note.revision,
    });
    await this.repo.delete(id, uuid);
    return { documentId, success: true };
  }

  private async requireOwned(
    id: number,
    uuid: string,
  ): Promise<NoteCaptureRow> {
    const row = await this.repo.findOwned(id, uuid);
    // 404 for "not yours" and "not there" alike: telling them apart leaks ids.
    if (!row) throw new NotFoundException('Captura no encontrada');
    return row;
  }
}
