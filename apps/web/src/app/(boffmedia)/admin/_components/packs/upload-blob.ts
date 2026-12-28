import { PacksService } from "@/services/api/boffmedia/packsService"
import type { ApiResponse } from "@/services/boffAPI"

/** Content hash of the file as the launcher will check it. Computed here as
 *  well as server-side so an already-stored blob can be skipped without
 *  uploading it first; the server still hashes what it receives, so a mismatch
 *  is impossible to sneak past. Reads the file whole: Web Crypto has no
 *  incremental hash, and the server caps a file at 512 MB. */
export async function sha512Hex(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-512", await file.arrayBuffer())
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

/** Larger files go up in parts: Cloudflare, in front of the API, refuses bodies
 *  over 100 MB, and parts are also what makes progress visible. */
const SINGLE_REQUEST_LIMIT = 16 * 1024 * 1024

/** No request may hang for good: after this it counts as a failed attempt. */
const REQUEST_TIMEOUT_MS = 3 * 60_000

/** Waits before the second and third attempts at one request. */
const RETRY_DELAYS_MS = [2_000, 10_000]
/** The API counts requests per minute, so a 429 clears after that long. */
const RATE_LIMIT_DELAY_MS = 61_000

export type BlobUploadResult =
  | { ok: true; sha512: string; fileSize: number; reused: boolean }
  /** `message` is the server's own reason; absent when it never answered. */
  | { ok: false; message?: string }

/** `progress` (0 to 1) only comes with files large enough to go up in parts. */
export type OnUploadState = (state: "hashing" | "uploading", progress?: number) => void

export const uploadPercent = (progress: number) => `${Math.floor(progress * 100)} %`

/** Hash → skip if already stored → otherwise upload. The sha512 that comes back
 *  from the server always wins: if it disagrees with ours the file changed
 *  under us mid-upload, and referencing the local one would ship a manifest the
 *  launcher can never verify.
 *
 *  Never throws: a request that dies on the network is this file's failure, and
 *  must not take the rest of an import with it. */
export async function uploadOverrideBlob(
  // Blob, not File: entries read out of an imported .mrpack/.zip are Blobs.
  file: Blob,
  onState?: OnUploadState,
): Promise<BlobUploadResult> {
  try {
    onState?.("hashing")
    const local = await sha512Hex(file)

    if (await isStored(local)) {
      return { ok: true, sha512: local, fileSize: file.size, reused: true }
    }

    if (file.size > SINGLE_REQUEST_LIMIT) {
      return await uploadInParts(file, local, (progress) => onState?.("uploading", progress))
    }
    onState?.("uploading")
    const res = await PacksService.uploadBlob(file, AbortSignal.timeout(REQUEST_TIMEOUT_MS))
    if (!res.success || !res.data) return { ok: false, message: res.userMessage }
    return { ok: true, sha512: res.data.sha512, fileSize: res.data.size, reused: false }
  } catch {
    return { ok: false }
  }
}

async function uploadInParts(
  file: Blob,
  sha512: string,
  onProgress: (progress: number) => void,
): Promise<BlobUploadResult> {
  onProgress(0)
  const started = await retrying(() => PacksService.startBlobUpload(file.size))
  if (!started.success || !started.data) return { ok: false, message: started.userMessage }
  const { uploadId, partSize } = started.data

  let finished = false
  try {
    for (let offset = 0; offset < file.size; offset += partSize) {
      const part = file.slice(offset, offset + partSize)
      const sent = await retrying((signal) =>
        PacksService.uploadBlobPart(uploadId, offset, part, signal),
      )
      if (!sent.success) return { ok: false, message: sent.userMessage }
      onProgress((offset + part.size) / file.size)
    }

    const done = await retrying(() => PacksService.completeBlobUpload(uploadId, sha512))
    // The first answer can get lost after the server has already published the
    // file; the second attempt then finds no upload, but the blob is there.
    if (!done.success && !(await isStored(sha512))) {
      return { ok: false, message: done.userMessage }
    }
    finished = true
    return { ok: true, sha512, fileSize: file.size, reused: false }
  } finally {
    // Best effort: the server sweeps whatever is left behind.
    if (!finished) void PacksService.abortBlobUpload(uploadId).catch(() => {})
  }
}

async function isStored(sha512: string): Promise<boolean> {
  const status = await within(PacksService.blobStatus(sha512))
  return status.success && status.data?.present === true
}

/** Repeat a request that failed for a reason that may pass: the network, a
 *  timeout, the rate limit or the server. Any other refusal is final. */
async function retrying<T>(
  send: (signal: AbortSignal) => Promise<ApiResponse<T>>,
): Promise<ApiResponse<T>> {
  for (let attempt = 0; ; attempt++) {
    let wait = RETRY_DELAYS_MS[attempt]
    try {
      const res = await within(send(AbortSignal.timeout(REQUEST_TIMEOUT_MS)))
      // 409: the server has not yet noticed that the previous attempt died.
      const mayPass = res.statusCode === 409 || res.statusCode === 429 || res.statusCode >= 500
      if (res.success || !mayPass || wait === undefined) return res
      if (res.statusCode === 429) wait = RATE_LIMIT_DELAY_MS
    } catch (error) {
      if (wait === undefined) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, wait))
  }
}

/** The JSON helpers take no signal, so this stops waiting for them instead. */
async function within<T>(request: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("request timed out")), REQUEST_TIMEOUT_MS)
  })
  try {
    return await Promise.race([request, timeout])
  } finally {
    clearTimeout(timer)
  }
}

export function overrideFileEntry(path: string, sha512: string, fileSize: number) {
  return {
    path,
    sha512,
    fileSize,
    source: { kind: "override" as const, blobSha512: sha512 },
  }
}
