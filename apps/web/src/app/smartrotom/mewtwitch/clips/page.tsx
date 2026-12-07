import { ClipsFeedView } from "./_components/ClipsFeedView"
import { parseTab } from "../_utils/clipsPlan"

type Param = string | string[] | undefined
const one = (v: Param) => (Array.isArray(v) ? v[0] : v)

/**
 * /clips?src=server|following|popular|channel&login=<login>&clip=<id> (D-53).
 * Anything unknown is the server tab; the view is remounted when the URL is
 * followed from another page, and rewrites it in place as the viewer moves.
 */
export default async function MewtwitchClipsPage({
  searchParams,
}: {
  searchParams: Promise<{ src?: Param; login?: Param; clip?: Param }>
}) {
  const { src, login, clip } = await searchParams
  const rawLogin = (one(login) ?? "").trim().toLowerCase()
  const tab = parseTab(one(src), rawLogin)
  const clipId = (one(clip) ?? "").trim().slice(0, 100) || undefined
  return (
    <ClipsFeedView key={`${tab}|${rawLogin}|${clipId ?? ""}`} initialTab={tab} login={rawLogin} initialClip={clipId} />
  )
}
