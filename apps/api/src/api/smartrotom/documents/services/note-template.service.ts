import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { sanitizeRichText } from '@/common/html/sanitize-rich-text';
import { NOTE_TEMPLATES_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import {
  INoteTemplatesRepository,
  NoteTemplateRow,
} from '../repositories/interfaces/note-templates.repository.interface';
import { DocumentService } from './document.service';

/** rotom_note_templates.content is a TEXT column, same cap as a note body. */
const MAX_CONTENT_BYTES = 65535;

@Injectable()
export class NoteTemplateService {
  constructor(
    @Inject(NOTE_TEMPLATES_REPOSITORY_TOKEN)
    private readonly repo: INoteTemplatesRepository,
    private readonly documentService: DocumentService,
  ) {}

  list(uuid: string): Promise<NoteTemplateRow[]> {
    return this.repo.findByUser(uuid);
  }

  /**
   * Saves a note the caller HOLDS (any role: a viewer may read it, so may keep
   * a copy for themselves) as one of their own templates. Content goes through
   * the same sanitiser and cap as a note body.
   */
  async createFromNote(
    uuid: string,
    noteId: number,
    name: string,
  ): Promise<NoteTemplateRow> {
    const cleanName = name?.trim();
    if (!cleanName) {
      throw new BadRequestException('La plantilla necesita un nombre');
    }
    const note = await this.documentService.getHeldDocument(noteId, uuid);
    const content = sanitizeRichText(note.content ?? '').trim();
    if (!content) {
      throw new BadRequestException('La nota esta vacia');
    }
    if (Buffer.byteLength(content, 'utf8') > MAX_CONTENT_BYTES) {
      throw new BadRequestException('La nota es demasiado grande');
    }
    const { insertId } = await this.repo.create({
      uuid,
      name: cleanName,
      content,
    });
    return this.requireOwned(insertId, uuid);
  }

  async rename(
    id: number,
    uuid: string,
    name: string,
  ): Promise<NoteTemplateRow> {
    const cleanName = name?.trim();
    if (!cleanName) {
      throw new BadRequestException('La plantilla necesita un nombre');
    }
    // 404 for "not yours" and "not there" alike: telling them apart leaks ids.
    await this.requireOwned(id, uuid);
    await this.repo.rename(id, uuid, cleanName);
    return this.requireOwned(id, uuid);
  }

  async remove(id: number, uuid: string): Promise<{ success: boolean }> {
    const affected = await this.repo.delete(id, uuid);
    if (affected === 0) throw new NotFoundException('Plantilla no encontrada');
    return { success: true };
  }

  private async requireOwned(
    id: number,
    uuid: string,
  ): Promise<NoteTemplateRow> {
    const row = await this.repo.findOwned(id, uuid);
    if (!row) throw new NotFoundException('Plantilla no encontrada');
    return row;
  }
}
