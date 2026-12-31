import { rotomAuthedGET, rotomAuthedPATCH, ApiResponse, rotomAuthedPOST } from "@/services/boffAPI";
import { NotificationResponseDto, NotificationsInboxDto } from '@boffmedia/shared';

export interface SendNotificationPayload {
  userUuid: string;
  type: string;
  title: string;
  body: string;
  link?: string;
}

export class NotificationsService {
  /**
   * Fetch the signed-in player's notification inbox (paginated). The owner is the
   * session token: the API ignores any `uuid` in the query.
   */
  static getNotifications(
    limit = 20,
    offset = 0,
  ): Promise<ApiResponse<NotificationsInboxDto>> {
    return rotomAuthedGET<NotificationsInboxDto>(
      `/notifications?limit=${limit}&offset=${offset}`,
    );
  }

  /**
   * Mark a single notification as read.
   */
  static markNotificationRead(
    id: number,
    uuid: string,
  ): Promise<ApiResponse<void>> {
    return rotomAuthedPATCH<void>(`/notifications/${id}/read`, { uuid });
  }

  /**
   * Mark all notifications as read for a user.
   */
  static markAllNotificationsRead(uuid: string): Promise<ApiResponse<void>> {
    return rotomAuthedPATCH<void>('/notifications/read-all', { uuid });
  }

  /**
   * Send a notification to a player (admin use).
   */
  static sendNotification(
    payload: SendNotificationPayload,
  ): Promise<ApiResponse<NotificationResponseDto>> {
    return rotomAuthedPOST<NotificationResponseDto>('/notifications/send', payload);
  }
}

export type { NotificationResponseDto, NotificationsInboxDto };
