// @vitest-environment node
import { createHash } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { PacksService } from "@/services/api/boffmedia/packsService"
import { uploadOverrideBlob } from "./upload-blob"

vi.mock("@/services/api/boffmedia/packsService", () => ({
  PacksService: {
    blobStatus: vi.fn(),
    uploadBlob: vi.fn(),
    startBlobUpload: vi.fn(),
    uploadBlobPart: vi.fn(),
    completeBlobUpload: vi.fn(),
    abortBlobUpload: vi.fn(),
  },
}))

const MIB = 1024 * 1024
const service = vi.mocked(PacksService)
const ok = <T,>(data: T) => ({ success: true, statusCode: 201, data })
const refused = (statusCode: number, userMessage?: string) => ({
  success: false,
  statusCode,
  userMessage,
})

const bytes = new Uint8Array(40 * MIB).map((_, i) => i % 251)
const file = new Blob([bytes])
const sha512 = createHash("sha512").update(bytes).digest("hex")

/** Runs the upload with every retry wait skipped. */
async function upload(blob: Blob, onState?: Parameters<typeof uploadOverrideBlob>[1]) {
  const pending = uploadOverrideBlob(blob, onState)
  let settled = false
  void pending.finally(() => (settled = true))
  while (!settled) await vi.advanceTimersByTimeAsync(1_000)
  return pending
}

describe("uploading a large file in parts", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    service.blobStatus.mockResolvedValue(ok({ present: false, sizeBytes: null }))
    service.startBlobUpload.mockResolvedValue(ok({ uploadId: "u1", partSize: 16 * MIB }))
    service.uploadBlobPart.mockImplementation(async (_id, offset, part) =>
      ok({ received: offset + part.size }),
    )
    service.completeBlobUpload.mockResolvedValue(ok({ sha512, size: file.size }))
    service.abortBlobUpload.mockResolvedValue({ success: true, statusCode: 200 })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.resetAllMocks()
  })

  it("sends every byte once, in order, and reports how much is up", async () => {
    const progress: number[] = []
    const result = await upload(file, (_state, done) => done !== undefined && progress.push(done))

    expect(result).toEqual({ ok: true, sha512, fileSize: file.size, reused: false })
    expect(service.uploadBlobPart.mock.calls.map(([, offset, part]) => [offset, part.size])).toEqual([
      [0, 16 * MIB],
      [16 * MIB, 16 * MIB],
      [32 * MIB, 8 * MIB],
    ])
    expect(service.completeBlobUpload).toHaveBeenCalledWith("u1", sha512)
    expect(progress).toEqual([0, 0.4, 0.8, 1])
    expect(service.uploadBlob).not.toHaveBeenCalled()
    expect(service.abortBlobUpload).not.toHaveBeenCalled()
  })

  it("keeps small files in one request", async () => {
    service.uploadBlob.mockResolvedValue(ok({ sha512: "s", size: 4 }))
    expect((await upload(new Blob(["tiny"]))).ok).toBe(true)
    expect(service.startBlobUpload).not.toHaveBeenCalled()
  })

  it("repeats only the part that was cut", async () => {
    service.uploadBlobPart
      .mockResolvedValueOnce(ok({ received: 16 * MIB }))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(refused(409))
    expect((await upload(file)).ok).toBe(true)
    expect(service.uploadBlobPart.mock.calls.map(([, offset]) => offset / MIB)).toEqual([0, 16, 16, 16, 32])
  })

  it("gives up instead of hanging when the server stops answering", async () => {
    service.uploadBlobPart.mockImplementation(() => new Promise(() => {}))
    expect(await upload(file)).toEqual({ ok: false })
    expect(service.uploadBlobPart).toHaveBeenCalledTimes(3)
    expect(service.abortBlobUpload).toHaveBeenCalledWith("u1")
  })

  it("passes on the server's reason without insisting", async () => {
    service.startBlobUpload.mockResolvedValue(refused(413, "Sin cuota"))
    expect(await upload(file)).toEqual({ ok: false, message: "Sin cuota" })
    expect(service.startBlobUpload).toHaveBeenCalledTimes(1)

    service.startBlobUpload.mockResolvedValue(ok({ uploadId: "u2", partSize: 16 * MIB }))
    service.completeBlobUpload.mockResolvedValue(refused(400, "El archivo ha llegado dañado"))
    expect(await upload(file)).toEqual({ ok: false, message: "El archivo ha llegado dañado" })
    expect(service.abortBlobUpload).toHaveBeenCalledWith("u2")
  })

  it("accepts a file that was published although the answer got lost", async () => {
    service.blobStatus
      .mockResolvedValueOnce(ok({ present: false, sizeBytes: null }))
      .mockResolvedValueOnce(ok({ present: true, sizeBytes: file.size }))
    service.completeBlobUpload
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(refused(404))
    expect((await upload(file)).ok).toBe(true)
  })
})
