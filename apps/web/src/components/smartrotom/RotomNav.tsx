"use client";
import { useEffect, useState, useCallback } from "react";
import { Socket } from "socket.io-client";
import BreadcrumbNav from "@/components/smartrotom/BreadcrumbNav";
import FicusAI from "@/features/ficusai/components/FicusAI";
import { usePathname } from "next/navigation";
import { getSmartRotomUser, cn } from "@/lib/utils";
import { Bell, Check, X, WifiOff } from "@boffmedia/ui";
import { SettingsPage } from "@/components/smartrotom/Settings";
import { SrPopover, SrPopoverTrigger, SrPopoverContent } from "@/components/smartrotom/chrome/SrPopover";
import { useBoffSession } from "@/services/useBoffSession";
import { MinecraftFunctions } from "@/components/smartrotom/MinecraftFunctions";
import { SrTooltip } from "@/components/smartrotom/chrome/SrTooltip";
import { NAV_ICON_BUTTON, SettingsIcon, AssistantIcon, NotificationIcon, NextButton, PrevButton, ReloadAction } from "@/components/smartrotom/chrome/NavButton";
import { SrSheet, SrSheetClose, SrSheetContent, SrSheetHeader, SrSheetTitle, SrSheetTrigger } from "@/components/smartrotom/chrome/SrSheet";
import useSocketStore from "@/stores/useSocketStore";
import { SmartRotomBadge, SmartRotomButton, SmartRotomPanel } from "@/components/smartrotom/ui";
import { NotificationsService } from "@/services/api/smartrotom/notificationsService";
import type { NotificationResponseDto } from "@boffmedia/shared";
import { useTranslations } from "next-intl";
import { ChangelogLink } from "./ChangelogLink";
import { NavClock } from "@/components/smartrotom/chrome/NavClock";
import { SR_FOCUS_RING } from "@/components/smartrotom/ui/focus";

import { toast } from "./behavior/toast";

export function RotomNav() {
  const { socket, connect } = useSocketStore();
  const { session } = useBoffSession();
  const t = useTranslations("smartrotom.nav");

  const [notifications, setNotifications] = useState<NotificationResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const loadNotifications = useCallback(async () => {
    if (!session) return;
    setIsLoading(true);
    setLoadError(false);
    try {
      const res = await NotificationsService.getNotifications();
      if (res.data) setNotifications(res.data.items);
      else setLoadError(true);
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [session]);

  const pathname = usePathname();

  useEffect(() => {
    if (!socket && session) {
      connect(getSmartRotomUser(session));
      return;
    }
  }, [socket, connect, session]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!socket) return;
    const handler = (notification: NotificationResponseDto) => {
      if (notification.type === "misiones") toast.success(notification.body || notification.title, 4500);
      setNotifications((prev) => [notification, ...prev.filter(item => item.id !== notification.id)]);
    };
    const refresh = () => window.dispatchEvent(new Event("rotom:apps-changed"));
    socket.on("apps:unlocked", refresh);
    socket.on("notification:new", handler);
    return () => {
      socket.off("apps:unlocked", refresh);
      socket.off("notification:new", handler);
    };
  }, [socket]);

  async function handleMarkRead(id: number) {
    if (!session) return;
    const uuid = getSmartRotomUser(session).uuid;
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: 1 } : n))
    );
    await NotificationsService.markNotificationRead(id, uuid);
  }

  async function handleMarkAllRead() {
    if (!session) return;
    const uuid = getSmartRotomUser(session).uuid;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: 1 })));
    await NotificationsService.markAllNotificationsRead(uuid);
  }

  return (
    <nav
      className={`h-[var(--sr-bar-h,3rem)] z-20 flex items-center gap-0.5 px-2 fixed w-full border-b border-sr-line backdrop-blur-sm ${
        pathname.includes("pokedex") ? "bg-sr-bg" : "bg-sr-panel"
      }`}
    >
      <PrevButton />
      <NextButton />
      <BreadcrumbNav className="flex-1 mx-2" />
      <span className="flex-1 sm:hidden" />
      <ChangelogLink />
      <SrSheet>
        <SrSheetTrigger className={NAV_ICON_BUTTON} aria-label={t("settings")} tooltip={t("settings")}>
          <SettingsIcon />
        </SrSheetTrigger>
        <SrSheetContent
          side="top"
          label={t("settings")}
          className="bg-sr-panel text-sr-txt border-b border-sr-line max-h-[80vh] overflow-y-auto"
        >
          <SrSheetClose
            aria-label={t("close")}
            className={`absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-none text-sr-txt-muted transition-colors hover:bg-sr-panel-2 hover:text-sr-txt ${SR_FOCUS_RING}`}
          >
            <X size={16} aria-hidden="true" />
          </SrSheetClose>
          <div className="mx-auto w-full max-w-[64rem] pb-2">
            <SrSheetHeader className="mb-6 flex flex-row items-center gap-4 space-y-0 pr-12">
              <SrSheetTitle className="font-display text-3xl font-bold leading-none text-sr-txt">
                {t("settings")}
              </SrSheetTitle>
              {/* Moved out of the bar: rarely needed, but the way out when a screen is stuck. */}
              <span className="ml-auto"><ReloadAction /></span>
            </SrSheetHeader>
            <SettingsPage />
          </div>
        </SrSheetContent>
      </SrSheet>
      <SrSheet>
        <SrSheetTrigger className={NAV_ICON_BUTTON} aria-label={t("assistant")} tooltip={t("assistant")}>
          <AssistantIcon />
        </SrSheetTrigger>
        <SrSheetContent
          side="right"
          label={t("assistant")}
          className="bg-sr-panel text-sr-txt border-l border-sr-line flex flex-col p-0 max-w-3xl"
        >
          <SrSheetClose
            aria-label={t("close")}
            className={`absolute right-4 top-4 z-10 grid h-8 w-8 place-items-center rounded-none text-sr-txt-muted transition-colors hover:bg-sr-panel-2 hover:text-sr-txt ${SR_FOCUS_RING}`}
          >
            <X size={16} aria-hidden="true" />
          </SrSheetClose>
          <div className="h-full overflow-hidden">
            <FicusAI />
          </div>
        </SrSheetContent>
      </SrSheet>
      <SrPopover>
        <SrPopoverTrigger
          className={NAV_ICON_BUTTON}
          aria-label={unreadCount > 0 ? t("notificationsUnread", { count: unreadCount }) : t("notifications")}
          tooltip={t("notifications")}
        >
          <NotificationIcon />
          {unreadCount > 0 && (
            <SmartRotomBadge variant="accent" aria-hidden="true" className="absolute -right-1 -top-1 z-50 h-5 px-1.5">
              {unreadCount > 99 ? "99+" : unreadCount}
            </SmartRotomBadge>
          )}
        </SrPopoverTrigger>
        <SrPopoverContent>
          <Notifications
            notifications={notifications}
            unreadCount={unreadCount}
            isLoading={isLoading}
            loadError={loadError}
            onRetry={loadNotifications}
            onMarkRead={handleMarkRead}
            onMarkAllRead={handleMarkAllRead}
          />
        </SrPopoverContent>
      </SrPopover>
      <span aria-hidden="true" className="mx-1 h-5 w-px bg-sr-line" />
      <NavClock />
      {/* Signed out, no socket is ever opened — "offline" would be a false alarm. */}
      {session && <SocketStatus socket={socket} />}
      <MinecraftFunctions />
    </nav>
  );
}

interface NotificationsProps {
  notifications: NotificationResponseDto[];
  unreadCount: number;
  isLoading: boolean;
  loadError: boolean;
  onRetry: () => void;
  onMarkRead: (id: number) => void;
  onMarkAllRead: () => void;
}

function Notifications({ notifications, unreadCount, isLoading, loadError, onRetry, onMarkRead, onMarkAllRead }: NotificationsProps) {
  const tNotif = useTranslations("nav.notifications");
  return (
    <SmartRotomPanel
      bodyClassName="p-0"
      className="w-80 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.7)]"
      title={
        <span className="flex items-center gap-2">
          <Bell className="text-sr-txt-muted" size={15} aria-hidden="true" />
          {tNotif("title")}
        </span>
      }
      aside={
        unreadCount > 0 ? (
          <SmartRotomBadge variant="accent">{unreadCount}</SmartRotomBadge>
        ) : undefined
      }
    >
      <div className="max-h-80 overflow-y-auto">
        {isLoading && (
          <p className="text-sr-txt-muted text-xs text-center py-4">{tNotif("loading")}</p>
        )}
        {!isLoading && loadError && (
          <div className="flex flex-col items-center gap-2 py-4">
            <p className="text-sr-txt-muted text-xs text-center">{tNotif("loadError")}</p>
            <SmartRotomButton variant="ghost" size="sm" onClick={onRetry}>
              {tNotif("retry")}
            </SmartRotomButton>
          </div>
        )}
        {!isLoading && !loadError && notifications.length === 0 && (
          <p className="text-sr-txt-muted text-xs text-center py-4">{tNotif("emptyState")}</p>
        )}
        {notifications.length > 0 && (
          <ul className="divide-y divide-sr-line">
            {notifications.map((notif) => (
              <li
                key={notif.id}
                className={cn(
                  "relative flex flex-col gap-1 py-2.5 pl-4 pr-3",
                  notif.isRead ? "text-sr-txt-muted" : "text-sr-txt"
                )}
              >
                {!notif.isRead && (
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-sr-accent" />
                )}
                <p className="text-sm font-medium leading-tight">{notif.title}</p>
                <p className="text-xs text-sr-txt-muted">{notif.body}</p>
                {!notif.isRead && (
                  <div className="flex justify-end">
                    <SmartRotomButton
                      variant="ghost"
                      size="sm"
                      onClick={() => onMarkRead(notif.id)}
                    >
                      <Check size={12} className="mr-1" aria-hidden="true" />
                      {tNotif("markRead")}
                    </SmartRotomButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {notifications.length > 0 && (
        <footer className="border-t border-sr-line p-2 flex justify-end">
          <SmartRotomButton
            variant="ghost"
            size="sm"
            onClick={onMarkAllRead}
          >
            <Check size={12} className="mr-1" aria-hidden="true" />
            {tNotif("markAllRead")}
          </SmartRotomButton>
        </footer>
      )}
    </SmartRotomPanel>
  );
}

function SocketStatus({ socket }: { socket: Socket | null }) {
  const connected = Boolean(socket && socket.connected);
  const t = useTranslations("smartrotom.nav");
  return (
    <SrTooltip content={connected ? t("connected", { id: socket?.id ?? "" }) : t("disconnected")}>
      <div role="img" aria-label={connected ? t("connected", { id: socket?.id ?? "" }) : t("disconnected")} className="flex h-8 items-center gap-1.5 px-2">
        {connected ? (
          <span className="h-2 w-2 rounded-full bg-sr-ok" />
        ) : (
          <>
            <WifiOff size={16} aria-hidden="true" className="text-sr-bad" />
            <span className="text-xs text-sr-bad">{t("offline")}</span>
          </>
        )}
      </div>
    </SrTooltip>
  );
}
