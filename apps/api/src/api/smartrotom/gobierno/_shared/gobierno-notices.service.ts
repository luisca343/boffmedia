import { Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { NotificationsService } from '../../notifications/notifications.service';

export const GOBIERNO_NOTICE_TYPE = 'gobierno';

// Where a notice opens: the citizen's own paperwork, or the staff case desk. The `?id=` is the
// case code, the same key the screens use to select a case.
export const noticeLink = {
  portada: '/smartrotom/gobierno',
  tramite: (code: string) =>
    `/smartrotom/gobierno/tramites?id=${encodeURIComponent(code)}`,
  // A wanted order's poster in Se busca; `?id=` is the order code.
  seBusca: (code: string) =>
    `/smartrotom/gobierno/se-busca?id=${encodeURIComponent(code)}`,
  caso: (code: string) =>
    `/smartrotom/gobierno/despacho/casos?id=${encodeURIComponent(code)}`,
};

export interface GobiernoNotice {
  title: string;
  body: string;
  link?: string;
}

// One notice per government event, to the single player it concerns. It rides the SmartRotom
// inbox the masthead bell reads (and its socket push), so there is no notices table of its own.
// Best effort: the event it describes has already happened, so a failed notice is logged, never
// thrown. It must never carry who reported a case; callers pass only what the recipient may see.
@Injectable()
export class GobiernoNoticesService {
  constructor(
    private readonly logger: Logger,
    private readonly notifications: NotificationsService,
  ) {}

  async notify(
    userUuid: string | null | undefined,
    notice: GobiernoNotice,
  ): Promise<void> {
    if (!userUuid) return;
    try {
      await this.notifications.createNotification({
        userUuid,
        type: GOBIERNO_NOTICE_TYPE,
        title: notice.title,
        body: notice.body,
        link: notice.link,
      });
    } catch (error) {
      this.logger.error(
        { err: error, userUuid },
        'Failed to create a Gobierno notice',
      );
    }
  }
}
