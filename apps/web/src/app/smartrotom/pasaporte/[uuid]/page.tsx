"use client"

import { useParams } from "next/navigation"
import { PassportBook } from "../_components/PassportBook"

/**
 * A trainer's passport read by someone else (the carné's QR opens it). Same book, read-only; the
 * book itself decides whether this is a visitor, the owner (it redirects) or an unissued passport.
 */
export default function PasaporteVisitorPage() {
  const { uuid } = useParams<{ uuid: string }>()
  return <PassportBook subjectUuid={uuid} />
}
