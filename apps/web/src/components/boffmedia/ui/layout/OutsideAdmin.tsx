"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"

/**
 * Site chrome that the admin console goes without. The console is a workspace:
 * anything under it makes the page scroll past the section being worked on.
 */
export function OutsideAdmin({ children }: { children: ReactNode }) {
  return usePathname().startsWith("/admin") ? null : children
}
