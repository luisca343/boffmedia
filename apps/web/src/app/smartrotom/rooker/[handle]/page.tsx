"use client"

import { useParams } from "next/navigation"
import { ProfileView } from "../_components/ProfileView"

/**
 * A trainer's page as a column: your own from the rail chip, or someone's deep link.
 * The page itself is `ProfileView`, which the reading pane renders too (`?p=u:<handle>`).
 */
export default function ProfilePage() {
  const { handle } = useParams<{ handle: string }>()
  return <ProfileView handle={handle} variant="column" />
}
