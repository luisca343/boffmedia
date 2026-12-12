import { Inject, Injectable } from '@nestjs/common';
import { DOCUMENTS_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import { IDocumentsRepository } from '../repositories/interfaces/documents.repository.interface';
import { NotificationsService } from '../../notifications/notifications.service';
import { DocumentService, NoteTurnView, TURN_TTL_MS } from './document.service';

const NOTES_LINK = '/smartrotom/notas';

/** One «Pedir el turno» notification per requester and note in this window. */
export const TURN_REQUEST_COOLDOWN_MS = 20_000;

export interface TurnState {
  /** True when the caller holds the turn after this call. */
  taken: boolean;
  /** Who holds the turn now (null = nobody). */
  turn: NoteTurnView | null;
}

/**
 * The edit turn of a shared note (RF-35): one holder types at a time. The turn
 * is two columns on rotom_documents (turn_uuid, turn_expires_at); a holder takes
 * it with one conditional UPDATE and keeps it alive with a heartbeat. It frees
 * itself 90 s after the last heartbeat, so a closed tab never locks a note.
 */
@Injectable()
export class NoteTurnService {
  /** note id + requester -> time of the last notification (in-process only). */
  private readonly lastRequest = new Map<string, number>();

  constructor(
    @Inject(DOCUMENTS_REPOSITORY_TOKEN)
    private readonly documentsRepository: IDocumentsRepository,
    private readonly documentService: DocumentService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Takes the turn when it is free, lapsed or already the caller's. */
  async take(id: number, uuid: string): Promise<TurnState> {
    await this.documentService.assertRole(id, uuid, 'editor');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + TURN_TTL_MS);
    const taken = await this.documentsRepository.takeTurn(
      id,
      uuid,
      now,
      expiresAt,
    );
    if (taken) {
      const name = (await this.documentsRepository.findPlayerName(uuid)) ?? '';
      return { taken: true, turn: { name, expiresAt, mine: true } };
    }
    return { taken: false, turn: await this.currentTurn(id, uuid, now) };
  }

  /** Keeps the caller's turn alive; same rules as `take`, so it also recovers a lapsed one. */
  heartbeat(id: number, uuid: string): Promise<TurnState> {
    return this.take(id, uuid);
  }

  /** Gives the turn up (typing stopped or the note was closed). */
  async release(id: number, uuid: string): Promise<{ released: boolean }> {
    await this.documentService.assertRole(id, uuid, 'viewer');
    return { released: await this.documentsRepository.releaseTurn(id, uuid) };
  }

  /**
   * «Pedir el turno»: tells the current holder, through the notification bell,
   * that someone wants to edit. Nothing to ask when the turn is free.
   */
  async request(id: number, uuid: string): Promise<{ requested: boolean }> {
    await this.documentService.assertRole(id, uuid, 'editor');
    const row = await this.documentsRepository.findDocumentById(id);
    const now = new Date();
    if (
      !row ||
      !row.turnUuid ||
      row.turnUuid === uuid ||
      !row.turnExpiresAt ||
      row.turnExpiresAt <= now
    ) {
      return { requested: false };
    }

    const key = `${id}:${uuid}`;
    const last = this.lastRequest.get(key);
    if (last !== undefined && now.getTime() - last < TURN_REQUEST_COOLDOWN_MS) {
      return { requested: false };
    }
    this.lastRequest.set(key, now.getTime());
    if (this.lastRequest.size > 500) this.pruneRequests(now.getTime());

    const requester =
      (await this.documentsRepository.findPlayerName(uuid)) ?? 'Alguien';
    await this.notifications.createNotification({
      userUuid: row.turnUuid,
      type: 'note_turn_request',
      title: 'Piden el turno de una nota',
      body: `${requester} quiere editar «${row.title}».`,
      link: NOTES_LINK,
    });
    return { requested: true };
  }

  private pruneRequests(nowMs: number): void {
    for (const [key, at] of this.lastRequest) {
      if (nowMs - at >= TURN_REQUEST_COOLDOWN_MS) this.lastRequest.delete(key);
    }
  }

  private async currentTurn(
    id: number,
    viewerUuid: string,
    now: Date,
  ): Promise<NoteTurnView | null> {
    const row = await this.documentsRepository.findDocumentById(id);
    if (!row?.turnUuid || !row.turnExpiresAt || row.turnExpiresAt <= now) {
      return null;
    }
    const name =
      (await this.documentsRepository.findPlayerName(row.turnUuid)) ?? '';
    return {
      name,
      expiresAt: row.turnExpiresAt,
      mine: row.turnUuid === viewerUuid,
    };
  }
}
