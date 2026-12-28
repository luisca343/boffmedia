"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type {
  ClapResponse,
  CreateNewsDto,
  EditorialBoardMember,
  FurretComment,
  FurretIssue,
  FurretServerFeedItem,
  FurretSubmission,
  News,
  NewsComment,
  NewsIssue,
  NewsResponse,
  UpdateFurretCommentDto,
  UpdateFurretIssueDto,
  UpdateNewsDto,
} from "@boffmedia/shared";

import {
  apiAuthedDELETEOrThrow,
  apiErrorCodeFrom,
  apiAuthedPOSTOrThrow,
  apiAuthedPUTOrThrow,
  rotomGETOrThrow,
  rotomPOSTOrThrow,
  rotomAuthedGETOrThrow,
  rotomAuthedPATCHOrThrow,
  rotomAuthedPOSTOrThrow,
  rotomMultipartPOSTOrThrow,
} from "@/services/boffAPI";
import { useBoffSession } from "@/services/useBoffSession";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";

import { toArticle, type FtArticle } from "../_utils/article";

/** The two 409 codes of the poll (catalog: FURRET_POLL_CLOSED / FURRET_POLL_LOCKED). */
export const POLL_CLOSED = "FURRET_POLL_CLOSED";
export const POLL_LOCKED = "FURRET_POLL_LOCKED";

/** The two 409 codes of the Buzón (catalog: FURRET_SUBMISSION_QUOTA / FURRET_LIMIT_REACHED). */
export const SUBMISSION_QUOTA = "FURRET_SUBMISSION_QUOTA";
export const LIMIT_REACHED = "FURRET_LIMIT_REACHED";

export type SubmissionKind = "foto" | "carta";
export type SubmissionStatus = "pending" | "finalist" | "winner" | "published" | "dropped";
/** The PATCH body (the generated DTO types `status` as an enum object, not as these strings). */
export interface DecideBody {
  status?: SubmissionStatus;
  reply?: string | null;
}

export const furretKeys = {
  all: () => ["furret", "news"] as const,
  // Separate entry on purpose: the editorial list contains unpublished drafts
  // and must never share a cache entry with the reader-facing one.
  editorial: () => ["furret", "news", "editorial"] as const,
  article: (id: number) => ["furret", "news", id] as const,
  comments: (id: number) => ["furret", "news", id, "comments"] as const,
  commentsStaff: (id: number) => ["furret", "news", id, "comments", "staff"] as const,
  board: () => ["furret", "board"] as const,
  issues: () => ["furret", "issues"] as const,
  // The weekly poll of one issue. `signedIn` is in the key because the answer
  // carries the viewer's own vote: signing in must refetch it.
  issue: (issue: number | "latest", signedIn: boolean) =>
    ["furret", "issue", issue, signedIn] as const,
  issueAll: () => ["furret", "issue"] as const,
  serverFeed: () => ["furret", "server-feed"] as const,
  // Staff Buzón of the latest issue, one entry per kind.
  submissions: (kind: SubmissionKind) => ["furret", "submissions", kind] as const,
  submissionsAll: () => ["furret", "submissions"] as const,
};

/**
 * The whole issue, in one request. Every screen reads from this: the API has no
 * pagination and the newsroom holds tens of rows, not thousands, so slicing it
 * client-side is cheaper than six endpoints — and it means the home, browse and
 * article screens all share one cache entry.
 */
function useNewsroomQuery(
  query: ReturnType<typeof useQuery<NewsResponse>>,
) {
  const articles = useMemo<FtArticle[]>(
    () => (query.data?.news ?? []).map(toArticle),
    [query.data],
  );

  // The API's `featured` is the cover. It can be absent (nothing featured yet),
  // in which case the newest published article carries the cover.
  const cover = useMemo<FtArticle | null>(() => {
    const flagged = query.data?.featured;
    if (flagged) return toArticle(flagged);
    return articles.find((a) => a.published) ?? null;
  }, [query.data, articles]);

  const published = useMemo(
    () => articles.filter((a) => a.published && a.id !== cover?.id),
    [articles, cover],
  );

  return { ...query, articles, cover, published };
}

/** Reader-facing. `/documents/news` returns PUBLISHED articles only. */
export function useNewsroom() {
  return useNewsroomQuery(
    useQuery({
      queryKey: furretKeys.all(),
      queryFn: () => rotomGETOrThrow<NewsResponse>("/documents/news"),
    }),
  );
}

/**
 * Editorial. The only caller that receives unpublished drafts, and the only one
 * that sends credentials — `/documents/news/all` is role-guarded to
 * WINGULL2_ADMIN / WINGULL2_FURRET. Kept on its own cache key so a draft can never
 * reach a reader screen through a shared entry.
 */
export function useNewsroomEditor() {
  return useNewsroomQuery(
    useQuery({
      queryKey: furretKeys.editorial(),
      queryFn: () => rotomAuthedGETOrThrow<NewsResponse>("/documents/news/all"),
    }),
  );
}

/** A single article. Seeded from the newsroom cache so a click paints instantly. */
export function useArticle(id: number) {
  const client = useQueryClient();

  return useQuery({
    queryKey: furretKeys.article(id),
    queryFn: () => rotomGETOrThrow<News>(`/documents/news/${id}`),
    enabled: Number.isFinite(id) && id > 0,
    select: toArticle,
    initialData: () => {
      const cached = client.getQueryData<NewsResponse>(furretKeys.all());
      return cached?.news.find((n) => n.id === id);
    },
  });
}

export function useComments(newsId: number, enabled = true) {
  return useQuery({
    queryKey: furretKeys.comments(newsId),
    queryFn: () => rotomGETOrThrow<NewsComment[]>(`/documents/news/${newsId}/comments`),
    enabled: enabled && Number.isFinite(newsId) && newsId > 0,
  });
}

/** The masthead — derived server-side by grouping news on (author, authorRole). */
export function useEditorialBoard() {
  return useQuery({
    queryKey: furretKeys.board(),
    queryFn: () => rotomGETOrThrow<EditorialBoardMember[]>("/documents/news/board"),
    staleTime: 10 * 60_000,
  });
}

/** The back-issue archive — derived server-side by grouping news on `issue`. */
export function useIssues() {
  return useQuery({
    queryKey: furretKeys.issues(),
    queryFn: () => rotomGETOrThrow<NewsIssue[]>("/documents/news/issues"),
    staleTime: 10 * 60_000,
  });
}

export function usePostComment(newsId: number) {
  const client = useQueryClient();
  const uuid = useRotomUuid();

  const mutation = useMutation({
    mutationFn: (body: string) =>
      rotomPOSTOrThrow<NewsComment>(`/documents/news/${newsId}/comments`, { uuid: uuid!, body }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: furretKeys.comments(newsId) });
    },
  });

  // Commenting is gated on being signed in — the comment is keyed by uuid.
  return { ...mutation, canComment: Boolean(uuid) };
}

/**
 * Staff view of an article's comments: every one, hidden included. Its own key
 * (under the reader one) so the reader list never inherits a hidden comment.
 */
export function useStaffComments(newsId: number, enabled: boolean) {
  return useQuery({
    queryKey: furretKeys.commentsStaff(newsId),
    queryFn: () =>
      rotomAuthedGETOrThrow<FurretComment[]>(`/documents/furret/news/${newsId}/comments`),
    enabled: enabled && Number.isFinite(newsId) && newsId > 0,
  });
}

/**
 * Staff hide / restore. Optimistic: the comment dims at once, and a failure
 * puts the list back as it was (the caller shows the error).
 */
export function useHideComment(newsId: number) {
  const client = useQueryClient();
  const key = furretKeys.commentsStaff(newsId);
  return useMutation({
    mutationFn: ({ id, hidden }: { id: number; hidden: boolean }) => {
      const body: UpdateFurretCommentDto = { hidden } as UpdateFurretCommentDto;
      return rotomAuthedPATCHOrThrow<FurretComment>(`/documents/furret/comments/${id}`, body);
    },
    onMutate: async ({ id, hidden }) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<FurretComment[]>(key);
      client.setQueryData<FurretComment[]>(key, (list) =>
        list?.map((c) => (c.id === id ? { ...c, hidden } : c)),
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: furretKeys.comments(newsId) });
    },
  });
}

/**
 * Applause. Optimistic: the counter is a vanity figure, so a reader should see
 * their clap land immediately rather than wait for a round trip — and a failure
 * simply rolls the number back.
 */
export function useClap(newsId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => rotomPOSTOrThrow<ClapResponse>(`/documents/news/${newsId}/clap`, {}),
    onMutate: async () => {
      await client.cancelQueries({ queryKey: furretKeys.article(newsId) });
      const previous = client.getQueryData<News>(furretKeys.article(newsId));
      if (previous) {
        client.setQueryData<News>(furretKeys.article(newsId), {
          ...previous,
          claps: (previous.claps ?? 0) + 1,
        });
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        client.setQueryData(furretKeys.article(newsId), context.previous);
      }
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: furretKeys.article(newsId) });
    },
  });
}

export function useSubscribeNewsletter() {
  return useMutation({
    mutationFn: (email: string) => rotomPOSTOrThrow("/documents/newsletter", { email }),
  });
}

/** Create/update/delete are token-authed (they are not rotom* calls). */
export function useSaveArticle() {
  const client = useQueryClient();
  const { session } = useBoffSession();
  const token = session?.user?.accessToken ?? "";

  return useMutation({
    mutationFn: ({ id, data }: { id: number | null; data: UpdateNewsDto }) =>
      id === null
        ? apiAuthedPOSTOrThrow<News>("/smartrotom/documents/news", data as CreateNewsDto, token)
        : apiAuthedPUTOrThrow<News>(`/smartrotom/documents/news/${id}`, data, token),
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: furretKeys.all() });
      void client.invalidateQueries({ queryKey: furretKeys.article(saved.id) });
    },
  });
}

/**
 * Promote or demote an article on the cover. The server owns the "one lead per
 * issue" rule (a featured write clears the issue's other lead), so this is the
 * same PUT as a save, carrying the stored title and body back unchanged because
 * the DTO requires them.
 */
export function useSetFeatured() {
  const client = useQueryClient();
  const { session } = useBoffSession();
  const token = session?.user?.accessToken ?? "";

  return useMutation({
    mutationFn: ({
      id,
      title,
      content,
      featured,
    }: {
      id: number;
      title: string;
      content: string;
      featured: boolean;
    }) => {
      const body: UpdateNewsDto = { title, content, featured };
      return apiAuthedPUTOrThrow<News>(`/smartrotom/documents/news/${id}`, body, token);
    },
    onSuccess: () => {
      // The prefix covers the reader list and the editorial list alike.
      void client.invalidateQueries({ queryKey: furretKeys.all() });
    },
  });
}

export function useDeleteArticle() {
  const client = useQueryClient();
  const { session } = useBoffSession();
  const token = session?.user?.accessToken ?? "";

  return useMutation({
    mutationFn: (id: number) => apiAuthedDELETEOrThrow(`/smartrotom/documents/news/${id}`, token),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: furretKeys.all() });
    },
  });
}

/**
 * One issue's weekly poll (or the latest issue's). Public: the viewer's token is
 * sent only when there is one, and then the answer includes their own vote.
 * Waits for the session to settle so a signed-in reader never flashes the
 * signed-out view first.
 */
export function useIssue(issue: number | "latest") {
  const { session, status } = useBoffSession();
  const token = session?.user?.accessToken ?? "";
  const path = `/documents/furret/issues/${issue}`;

  return useQuery({
    queryKey: furretKeys.issue(issue, Boolean(token)),
    queryFn: () =>
      token ? rotomAuthedGETOrThrow<FurretIssue>(path) : rotomGETOrThrow<FurretIssue>(path),
    enabled: status !== "loading" && (issue === "latest" || issue > 0),
    retry: false,
  });
}

/**
 * «En el servidor»: the Redacción breve plus the Torneos and Gobierno events
 * that are open or running. Public and a bonus on the cover: while it loads or
 * fails the page simply has no block and no notices in the ticker (the API
 * already skips a failing source and caches the answer for 60 s).
 */
export function useServerFeed() {
  return useQuery({
    queryKey: furretKeys.serverFeed(),
    queryFn: () => rotomGETOrThrow<FurretServerFeedItem[]>("/documents/furret/server-feed"),
    staleTime: 60_000,
    retry: false,
  });
}

/**
 * Writes a fresh poll state into the signed-in cache entries of that issue (the
 * answer carries the caller's own vote, so the signed-out entry must not get it).
 */
function useIssueSync() {
  const client = useQueryClient();
  return (state: FurretIssue) => {
    for (const key of [state.issue, "latest" as const]) {
      const cacheKey = furretKeys.issue(key, true);
      const cached = client.getQueryData<FurretIssue>(cacheKey);
      // `latest` can point at another issue: refresh only the entry that matches.
      if (cached && cached.issue === state.issue) client.setQueryData(cacheKey, state);
    }
  };
}

/**
 * A player's vote (or change of vote). The voter is the session's Minecraft
 * uuid on the server — never sent from here. The answer is the new state, so
 * the counts update without a second request.
 */
export function useVote(issue: number) {
  const client = useQueryClient();
  const sync = useIssueSync();
  return useMutation({
    mutationFn: (option: number) =>
      rotomAuthedPOSTOrThrow<FurretIssue>(`/documents/furret/issues/${issue}/vote`, { option }),
    onSuccess: sync,
    onError: (error) => {
      // The poll closed under the reader: re-read it so the results view takes over.
      if (apiErrorCodeFrom(error) === POLL_CLOSED) {
        void client.invalidateQueries({ queryKey: furretKeys.issueAll() });
      }
    },
  });
}

/** Staff save of the issue's poll (the whole card in one PATCH). */
export function useSaveIssue(issue: number) {
  const client = useQueryClient();
  const sync = useIssueSync();
  return useMutation({
    mutationFn: (data: UpdateFurretIssueDto) =>
      rotomAuthedPATCHOrThrow<FurretIssue>(`/documents/furret/issues/${issue}`, data),
    onSuccess: (state) => {
      sync(state);
      void client.invalidateQueries({ queryKey: furretKeys.issueAll() });
    },
    onError: (error) => {
      // A vote landed while staff had the form open: re-read so the locked view takes over.
      if (apiErrorCodeFrom(error) === POLL_LOCKED) {
        void client.invalidateQueries({ queryKey: furretKeys.issueAll() });
      }
    },
  });
}

/**
 * A reader's photo or letter for the latest issue. Multipart because a photo
 * is a file: the shared rotom multipart helper adds `server` and the Bearer.
 * The server owns the quota (one of each per player per issue) and answers
 * 409 FURRET_SUBMISSION_QUOTA when it is used up, so nothing is counted here.
 */
export function useSendSubmission() {
  return useMutation({
    mutationFn: ({ kind, text, image }: { kind: SubmissionKind; text: string; image?: File }) =>
      rotomMultipartPOSTOrThrow<FurretSubmission>(
        "/documents/furret/submissions",
        { kind, text },
        image ? { image } : {},
      ),
  });
}

/** Staff Buzón: every submission of one kind for the latest issue, newest first. */
export function useSubmissions(kind: SubmissionKind) {
  return useQuery({
    queryKey: furretKeys.submissions(kind),
    queryFn: () =>
      rotomAuthedGETOrThrow<FurretSubmission[]>(
        `/documents/furret/submissions?kind=${kind}&issue=latest`,
      ),
    retry: false,
  });
}

/**
 * Staff decision on one submission (status and/or Furret's reply). The same
 * status again returns it to pending, so Ganadora / Finalista / Publicar /
 * Descartar are all toggles. A winner or publication also changes Portada, so
 * the issue is refetched too; a 409 FURRET_LIMIT_REACHED means the page was
 * stale, so the list is re-read and the disabled buttons catch up.
 */
export function useDecideSubmission(kind: SubmissionKind) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: DecideBody }) =>
      rotomAuthedPATCHOrThrow<FurretSubmission>(`/documents/furret/submissions/${id}`, data),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: furretKeys.submissions(kind) });
      void client.invalidateQueries({ queryKey: furretKeys.issueAll() });
    },
    onError: (error) => {
      if (apiErrorCodeFrom(error) === LIMIT_REACHED) {
        void client.invalidateQueries({ queryKey: furretKeys.submissions(kind) });
      }
    },
  });
}

/** Pending photos + letters, for the Buzón tab label. 0 until both lists load. */
export function useBuzonPending() {
  const fotos = useSubmissions("foto");
  const cartas = useSubmissions("carta");
  const count = (rows: FurretSubmission[] | undefined) =>
    (rows ?? []).filter((r) => r.status === "pending").length;
  return { fotos: count(fotos.data), cartas: count(cartas.data) };
}
