/**
 * Foto: what the client does to an image before Rooker's upload route sees it.
 *
 * Limits mirror the API (jpg / png / webp, 8 MB). An in-game screenshot comes back as a data
 * URL of the whole window (often 4K), so it is drawn onto a canvas no wider than 1920 and kept
 * as a JPEG, which lands well under the cap. Rooker-local copy of FotoSemana's downscale; moving
 * both to a shared helper is a separate task.
 */

export const PHOTO_MAX_BYTES = 8 * 1024 * 1024
export const PHOTO_MAX_WIDTH = 1920
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const

export type PhotoProblem = "type" | "size"

/** Why a picked file cannot be sent, or null when it can. */
export function checkPhotoFile(file: Pick<File, "type" | "size">): PhotoProblem | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return "type"
  if (file.size > PHOTO_MAX_BYTES) return "size"
  return null
}

export async function downscaleToJpeg(dataUrl: string): Promise<File> {
  const img = new Image()
  img.src = dataUrl
  await img.decode()
  const scale = Math.min(1, PHOTO_MAX_WIDTH / img.naturalWidth)
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(img.naturalWidth * scale)
  canvas.height = Math.round(img.naturalHeight * scale)
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("no canvas")
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88))
  if (!blob) throw new Error("no blob")
  return new File([blob], "captura.jpg", { type: "image/jpeg" })
}
