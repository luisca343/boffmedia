"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid";
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import { ApiError } from "@/services/boffAPI";
import { useBoffSession } from "@/services/useBoffSession";
import useSocketStore from "@/stores/useSocketStore";
import type { SmartRotomUser } from "@/types";
import { CHATS_KEY, useChatList } from "../_hooks/useChatList";
import { useChatSocket } from "../_hooks/useChatSocket";
import { useChatUrl } from "../_hooks/useChatUrl";
import { useThread } from "../_hooks/useThread";
import { useUndo } from "../_hooks/useUndo";
import { useChatSettings } from "../_stores/useChatSettings";
import type { ChatVM, MsgVM } from "../_types/view";
import { memberName } from "../_utils/chat";
import { resolveInk } from "../_utils/inks";
import { isMegafonia } from "../_utils/megafonia";
import { ContextPanel } from "./context/ContextPanel";
import { BlockDialog, ReportDialog } from "./dialogs";
import { Conversation, useCall } from "./conversation/Conversation";
import { Flash, useFlash } from "./Flash";
import { Inbox, type InboxTab, type LoadState } from "./inbox/Inbox";
import { useChatCreator } from "./inbox/People";
import { ConvSkeleton, ErrorBoard, NoChatBoard, NoSessionBoard, NotFoundBoard } from "./states";
import { Viewer } from "./Viewer";

const WIDE = 1280;
const HL_MS = 2200;

/** The open modal: confirm a block, or pick a reason to report one message. */
type Dlg = { kind: "block"; uuid: string; name: string } | { kind: "report"; messageId: number; name: string };

/**
 * The ChatApp root (`.ca`): skin, theme and ink on the element, the inbox, the conversation, the context
 * panel, the toast and the capture viewer. It mounts the socket subscription once, owns which chat is
 * open (`?chat=`), and picks the board for loading, error, no session, no chats, no chat selected and
 * not found.
 */
export function ChatApp() {
  const t = useTranslations("chatapp");
  const qc = useQueryClient();
  const mode = useRotomMode();
  const skin = useChatSettings((s) => s.skin);
  const inkId = useChatSettings((s) => s.inkId);
  const { session, status } = useBoffSession();
  const username = useRotomUsername();
  const { flash, show, dismiss } = useFlash();
  const list = useChatList(show);
  const { myUuid } = list;
  const me = myUuid ?? "";

  const chatIds = list.isLoading || list.error ? null : list.chats.map((c) => c.id);
  const url = useChatUrl(chatIds);
  const active = useMemo(() => list.chats.find((c) => c.id === url.chatId) ?? null, [list.chats, url.chatId]);
  useChatSocket(myUuid, active?.id ?? null);
  const thread = useThread(active, myUuid, show);
  const call = useCall(active, me, show);
  const undo = useUndo();

  const [tab, setTab] = useState<InboxTab>("chats");
  const [listOn, setListOn] = useState(false);
  const [ctxOpen, setCtxOpen] = useState<boolean | null>(null);
  const [wide, setWide] = useState(false);
  const [inSearch, setInSearch] = useState(false);
  const [hl, setHl] = useState<string | null>(null);
  const [viewerKey, setViewerKey] = useState<string | null>(null);
  const [dlg, setDlg] = useState<Dlg | null>(null);
  const root = useRef<HTMLDivElement>(null);
  // An explicit close while docked sticks for the session; narrowing turns the dock into a closed sheet.
  const wasWide = useRef(false);
  const closedOnWide = useRef(false);
  const hlTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The context panel docks from 1280 px of the app's own width; below that it is a sheet.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth >= WIDE;
      setWide(w);
      setCtxOpen((prev) => {
        if (prev === null) return w && !closedOnWide.current;
        if (w && !wasWide.current) return !closedOnWide.current;
        if (!w && wasWide.current) return false;
        return prev;
      });
      wasWide.current = w;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => () => {
    if (hlTimer.current) clearTimeout(hlTimer.current);
  }, []);

  const jump = useCallback((key: string | null) => {
    if (hlTimer.current) clearTimeout(hlTimer.current);
    setHl(key);
    if (key) hlTimer.current = setTimeout(() => setHl(null), HL_MS);
  }, []);

  const openChat = useCallback(
    (id: number, key?: string) => {
      url.select(id);
      setTab("chats");
      setListOn(false);
      setInSearch(false);
      if (!wide) setCtxOpen(false);
      jump(key ?? null);
    },
    [url, wide, jump],
  );

  const { openDirect } = useChatCreator(me, list.chats, list.refetch, openChat, show);

  const toTab = (next: InboxTab) => {
    setTab(next);
    setListOn(true);
  };

  const closeSheet = () => {
    if (!wide) setCtxOpen(false);
  };

  const toggleFind = () => {
    setInSearch((v) => !v);
    setHl(null);
  };

  const reconnect = () => {
    const s = useSocketStore.getState();
    if (s.socket && s.connectionState !== "failed") s.socket.connect();
    else if (session?.user) s.connect(session.user as unknown as SmartRotomUser);
  };
  const connectionState = useSocketStore((s) => s.connectionState);
  const connecting = useSocketStore((s) => s.isConnecting);

  const askBlock = (uuid: string, name: string) => setDlg({ kind: "block", uuid, name });
  const askReport = (row: MsgVM) => {
    if (row.id == null || !active) return;
    setDlg({ kind: "report", messageId: row.id, name: memberName(active, row.uuid) });
  };

  const leaveGroup = (chat: ChatVM) => {
    const before = qc.getQueryData<ChatVM[]>(CHATS_KEY);
    const key = `leave:${chat.id}`;
    qc.setQueryData<ChatVM[]>(CHATS_KEY, (prev) => prev?.filter((c) => c.id !== chat.id));
    url.close();
    closeSheet();
    undo.schedule(key, {
      commit: async () => {
        try {
          await ChatAppService.removeMemberFromGroup(chat.id, me, { groupId: chat.id, uuid: me, requestingUserUuid: me });
          void qc.invalidateQueries({ queryKey: CHATS_KEY });
        } catch (e) {
          show(e instanceof ApiError && e.statusCode === 409 ? t("ctx.nameAdminFirst") : t("ctx.leaveFailed"));
          throw e;
        }
      },
      revert: () => {
        if (before) qc.setQueryData(CHATS_KEY, before);
        void qc.invalidateQueries({ queryKey: CHATS_KEY });
      },
    });
    show(t("ctx.left", { name: chat.name }), () => undo.cancel(key));
  };

  // ---- which board
  const noSession = status === "unauthenticated" || (status === "authenticated" && !myUuid);
  const state: LoadState = noSession ? "nosession" : status === "loading" || list.isLoading ? "loading" : list.error ? "error" : "ready";
  const pane = (active || (state === "ready" && url.notFound)) && !listOn ? "conv" : "list";
  const offline = state === "ready" && connectionState !== "connected" && !connecting;
  const inkVars = resolveInk(skin, inkId, mode === "dark" ? "dark" : "light") as unknown as CSSProperties;

  let convBody: ReactNode;
  if (state === "loading") convBody = <ConvSkeleton />;
  else if (state === "nosession") convBody = <NoSessionBoard />;
  else if (state === "error") convBody = <ErrorBoard onRetry={() => void list.refetch()} />;
  else if (url.notFound) convBody = <NotFoundBoard onPeople={() => toTab("gente")} />;
  else if (!active) convBody = <NoChatBoard onPeople={() => toTab("gente")} />;
  else
    convBody = (
      <Conversation
        chat={active}
        myUuid={me}
        username={username}
        thread={thread}
        list={list}
        call={call}
        ctxOpen={!!ctxOpen}
        onToggleCtx={() => {
          if (wide) closedOnWide.current = !!ctxOpen;
          setCtxOpen((v) => !v);
        }}
        onBack={() => setListOn(true)}
        inSearch={inSearch}
        onToggleFind={toggleFind}
        highlight={hl}
        onHighlight={(key) => {
          if (hlTimer.current) clearTimeout(hlTimer.current);
          setHl(key);
        }}
        offline={offline}
        onReconnect={reconnect}
        onViewCapture={setViewerKey}
        onFlash={show}
        onBlock={askBlock}
        onReport={askReport}
      />
    );

  return (
    <div
      ref={root}
      className="ca"
      data-skin={skin}
      data-theme={mode === "dark" ? "noche" : undefined}
      data-pane={pane}
      style={inkVars}
    >
      <Inbox
        tab={tab}
        onTab={toTab}
        list={list}
        state={state}
        activeId={active?.id ?? null}
        onOpenChat={openChat}
        offline={offline}
        onReconnect={reconnect}
        onFlash={show}
        older={{ can: !!active && !thread.atStart, loading: thread.loadingOlder, load: () => void thread.loadOlder() }}
      />
      <main className="conv">{convBody}</main>
      {state === "ready" && active && ctxOpen && !isMegafonia(active) && (
        <ContextPanel
          chat={active}
          myUuid={me}
          rows={thread.rows}
          outOfGame={call.outOfGame}
          sheet={!wide}
          onClose={() => {
            if (wide) closedOnWide.current = true;
            setCtxOpen(false);
          }}
          onCall={call.call}
          onFind={() => {
            setInSearch(true);
            closeSheet();
          }}
          onTogglePin={() => list.togglePin(active.id, !active.pinned)}
          onToggleMute={() => list.toggleMute(active.id, !active.muted)}
          onJump={(key) => {
            closeSheet();
            jump(key);
          }}
          onViewCapture={setViewerKey}
          onFlash={show}
          undo={undo}
          onWrite={(uuid, username) => openDirect({ uuid, username })}
          onLeave={() => leaveGroup(active)}
          onBlock={askBlock}
          onReport={askReport}
        />
      )}
      {dlg?.kind === "block" && <BlockDialog uuid={dlg.uuid} name={dlg.name} onClose={() => setDlg(null)} onFlash={show} />}
      {dlg?.kind === "report" && <ReportDialog messageId={dlg.messageId} name={dlg.name} onClose={() => setDlg(null)} onFlash={show} />}
      <Flash flash={flash} onDismiss={dismiss} />
      {active && viewerKey && (
        <Viewer
          chat={active}
          myUuid={me}
          rows={thread.rows}
          startKey={viewerKey}
          onClose={() => setViewerKey(null)}
          onJump={(key) => {
            setViewerKey(null);
            closeSheet();
            jump(key);
          }}
        />
      )}
    </div>
  );
}
