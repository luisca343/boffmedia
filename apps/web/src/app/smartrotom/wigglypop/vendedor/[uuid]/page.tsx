"use client"

import { use } from "react"
import { SellerProfile } from "../../_components/seller/SellerProfile"

/** A seller's public stall. The profile itself lives in `SellerProfile`. */
export default function SellerPage({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = use(params)
  return <SellerProfile uuid={uuid} />
}
