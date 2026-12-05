export {
  apiUrl,
  assetUrl,
  siteUrl,
  configureToolHost,
  getToolHost,
  hasToolHost,
  openUrl,
  saveFile,
  ToolApiError,
  toolApi,
  toolDb,
  toolNetwork,
  toolOutbox,
  toolSession,
  toolStorage,
  publicSiteUrl,
} from "./host";
export type {
  SaveFileData,
  SaveFileRequest,
  SaveFileResult,
  ToolApi,
  ToolApiAuth,
  ToolApiRequest,
  ToolApiUrl,
  ToolAssetUrl,
  ToolSiteUrl,
  ToolStreamRequest,
  ToolCapability,
  ToolHost,
  ToolNetwork,
  ToolStorage,
} from "./host";

export type {
  ToolData,
  ToolDb,
  ToolDoc,
  ToolFlushResult,
  ToolOutbox,
  ToolOutboxEntry,
  ToolOutboxOp,
  ToolOutboxRejection,
} from "./data";
export { createWebData } from "./web-data";
export { createToolSession } from "./session";
export { isRetryableToolApiError, retryToolApiRequest } from "./retry";
export type { ToolApiRetryOptions } from "./retry";
export type { ToolSession, ToolSessionStatus, ToolSessionUser } from "./session";

export {
  isToolChromeLocked,
  lockToolChrome,
  subscribeToolChrome,
  useToolChromeLock,
  useToolChromeLocked,
} from "./chrome";

export {
  hasToolNavGuard,
  registerToolNavGuard,
  runToolNavGuards,
  useToolNavGuard,
} from "./nav-guard";
export type { ToolNavGuardFn, ToolNavIntent } from "./nav-guard";

export { useToolOnline, useToolPending, useToolSession, useToolSync } from "./hooks";
export type { ToolSessionView, ToolSyncView } from "./hooks";

export {
  SYNC_RETRY,
  createRetryScheduler,
  deriveSyncStatus,
  retryDelayMs,
} from "./sync-policy";
export type {
  DeriveSyncStatusInput,
  RetryScheduler,
  RetrySchedulerOptions,
  SyncRetryPolicy,
  ToolSyncState,
  ToolSyncStatus,
} from "./sync-policy";

export { getTool, isToolListedTo, isToolNew, isToolVisibleTo, listTools, registerTools, TOOL_NEW_WINDOW_DAYS } from "./registry";
export { buildSearchText, filterTools, matchTool, normalizeSearch } from "./search";
export type { SearchFields } from "./search";
export type { ToolDomain, ToolLayout, ToolManifest } from "./registry";

export {
  ToolAccessContext,
  ToolAccessProvider,
  useIsToolAccessible,
  useToolAccessView,
} from "./access";
export type { ToolAccessView } from "./access";
export type { ToolAccessMap, ToolAccessState, ToolId } from "@boffmedia/tool-access";

export {
  createWebApi,
  createWebApiUrl,
  createWebNetwork,
  createWebStorage,
  createWebToolHost,
  webAssetUrl,
  webSiteUrl,
  webOpenUrl,
  webSaveFile,
} from "./web";
export type { ToolTokenSource } from "./web";

export {
  buildShareSuffix,
  composeShareUrl,
  decodeSharePayload,
  encodeSharePayload,
  readSharePayload,
} from "./share-url";
export type { ShareMode } from "./share-url";
export { makeSaveId, normalizeSaveName, renameSave, sortSaves, SAVE_NAME_MAX } from "./saves";
export type { SavedConfig } from "./saves";
export { isShallowDirty } from "./reset";
export { useToolShareLink } from "./use-tool-share";
export type { ToolLocation, ToolShareLink, ToolShareOptions } from "./use-tool-share";
export { useToolSaves } from "./use-tool-saves";
export type { ToolSaves } from "./use-tool-saves";
export { useToolReset } from "./use-tool-reset";
export type { ToolReset } from "./use-tool-reset";
export { downloadFile, downloadText, readFileInput, readFileText } from "./files";
export type { DownloadOptions } from "./files";
