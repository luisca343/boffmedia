import { useCallback, useEffect, useState } from "react"
import { read, type Frame } from "../_components/model"
import { contractJob, readContract } from "../_utils/contract"
import { contractInHand, holdContract } from "../_utils/inHand"
import { freightJob, parcelJob, type Job, type JobKind } from "../_utils/job"
import { landPilot } from "../_utils/pilot"
import { useDispatch, type Dispatch } from "./useDispatch"

/** What the server says, with no parcel in the answer, when one has just been closed. Any other text is a refusal. */
const CLOSED = "Servicio cerrado"

/**
 * The job the player carries, from any of the three services that give one. A player carries one at a time: the server
 * refuses a second. Only a job under way is followed; the offers are read once.
 */
export function useJob() {
  const [held, setHeld] = useState<string | null>(null)
  useEffect(() => setHeld(contractInHand()), [])
  const hold = useCallback((id: string | null) => {
    holdContract(id)
    setHeld(id)
  }, [])

  const parcel = useDispatch({
    reading: read.parcel,
    follow: (f) => parcelJob(f) !== null,
    whole: (f, cmd) => Boolean(f.job) || cmd === read.parcel || f.message === CLOSED,
  })
  const freight = useDispatch({
    reading: read.freight,
    enabled: !landPilot,
    follow: (f) => freightJob(f) !== null,
    whole: (f, cmd) => Boolean(f.id) || cmd === read.freight,
    hold: (f) => f?.state === "OFFER",
  })
  const contract = useDispatch({
    reading: `private:view:${held}`,
    enabled: !landPilot && held !== null,
    follow: (f) => contractJob(f) !== null,
    whole: (f) => Boolean(f.id),
  })

  // A contract that is delivered, or that somebody else ended, stops being the player's.
  const over = held !== null && contract.frame?.id === held && readContract(contract.frame)?.carrying === false
  useEffect(() => {
    if (over) hold(null)
  }, [over, hold])

  const sources: Record<JobKind, Dispatch> = { parcel, freight, contract }
  const job: Job | null = parcelJob(parcel.frame) ?? freightJob(freight.frame) ?? (held ? contractJob(contract.frame) : null)

  /** Sends one action of a job. When it ends, the next reading brings the next offer. */
  const act = async (kind: JobKind, cmd: string): Promise<Frame | null> => {
    const answer = await sources[kind].send(cmd)
    if (answer?.message === CLOSED) parcel.refresh()
    return answer
  }
  return { job, parcel, freight, contract, sources, act, hold }
}

export type CurrentJob = ReturnType<typeof useJob>
