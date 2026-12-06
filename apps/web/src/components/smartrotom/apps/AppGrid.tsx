"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import { Loading } from "@/components/smartrotom/Loading"
import { useOrderApps } from "@/hooks/apps/useOrderApps"
import { SortableContext } from "@dnd-kit/sortable"
import { DndContext, type DragEndEvent, type Modifier, DragOverlay, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core"
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable"
import { SmartRotomAppExtended } from "@/types"
import { snapCenterToCursor } from "@dnd-kit/modifiers"
import { stablePositionStrategy } from "@/lib/drag-and-drop"
import { useActiveDragItem, DEFAULT_SENSOR_CONFIGS, COLLISION_STRATEGIES, DROP_ANIMATIONS } from '@/lib/dnd-kit-setup'
import AppSlot from './AppSlot'
import { App, AppPlate } from "./App"
import { useTranslations } from "next-intl"
import { SR_FOCUS_RING } from "@/components/smartrotom/ui/focus"
// Grid configuration. `app.order` IS the 0-based index into these cells, so this
// size is a contract with the API, not a local layout choice: keep it in step with
// `APP_GRID_COLS/ROWS` in apps/api/src/api/smartrotom/apps/app-grid.constants.ts,
// which is what picks the slot for a newly added app.
const GRID_COLS = 8
const GRID_ROWS = 6
const TOTAL_SLOTS = GRID_COLS * GRID_ROWS

// The lifted app rides up and to the right of the pointer instead of centred on it, so
// the cell under the pointer (the drop target, orange) stays in view. Pointer drags only:
// a keyboard drag has no pointer to clear.
const liftOffCursor: Modifier = (args) => {
  const t = snapCenterToCursor(args)
  const rect = args.draggingNodeRect
  if (!rect || args.activatorEvent?.type.startsWith("key")) return t
  return { ...t, x: t.x + rect.width * 0.5, y: t.y - rect.height * 0.5 }
}

interface AppGridProps {
  apps: SmartRotomAppExtended[]
  setApps: (apps: SmartRotomAppExtended[]) => void
  /** The dock is still loading: show placeholder plates where the apps will land. */
  loading?: boolean
  /** The dock failed to load. Shown as such, never as an empty phone. */
  error?: string | null
  onRetry?: () => void
  className?: string
}

const GRID_CLASS =
  "grid w-full grid-cols-8 gap-x-[1.5vw] gap-y-[3.5vh] px-[3.5vw] pb-16 select-none [--app-icon:clamp(4.5rem,min(6vw,12vh),8.5rem)] [--app-label:clamp(0.875rem,1vw,1.25rem)]"

// How many apps the player had last time, so the placeholders match the real grid
// and nothing shifts when it arrives. A first visit falls back to two rows.
const COUNT_KEY = "sr-app-count"
const DEFAULT_COUNT = GRID_COLS * 2
// A soft decelerating ease, no spring: icons settle instead of bouncing.
const EASE_OUT = [0.22, 1, 0.36, 1] as const

export default function AppGrid({ apps, setApps, loading = false, error = null, onRetry, className }: AppGridProps) {
  const { orderApps, isLoading: isSaving } = useOrderApps()
  const t = useTranslations("smartrotom.appGrid")
  const reduceMotion = useReducedMotion()
  // The entry animation plays once, when the apps first arrive (not on the empty first
  // render, which used to spend it on nothing). Reorders never replay it.
  const entryDone = useRef(false)
  const animateEntry = !reduceMotion && !entryDone.current
  const ready = !loading && !error
  useEffect(() => {
    if (!ready) return
    entryDone.current = true
    try {
      localStorage.setItem(COUNT_KEY, String(apps.length))
    } catch {
      /* storage unavailable */
    }
  }, [ready, apps.length])
  
  // Use the same drag and drop setup as PC page
  const { activeDragItem, handleDragStart, handleDragEnd } = useActiveDragItem()
  // Same sensors as useDndSensors, except keyboard pickup is Space only: the app link
  // is the single focus stop, so Enter must stay free to open the app.
  const pointerSensor = useSensor(PointerSensor, {
    activationConstraint: DEFAULT_SENSOR_CONFIGS.pointer.activationConstraint,
  })
  const keyboardSensor = useSensor(KeyboardSensor, {
    coordinateGetter: sortableKeyboardCoordinates,
    keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
  })
  const sensors = useSensors(pointerSensor, keyboardSensor)

  // Create a fixed grid with apps positioned by their order
  const createGridSlots = () => {
    const slots: (SmartRotomAppExtended | null)[] = new Array(TOTAL_SLOTS).fill(null)
    
    // Sort apps by their order and place them in the grid
    const sortedApps = [...apps].sort((a, b) => (a.order || 0) - (b.order || 0))

    // An app whose stored order is off the grid, or whose cell is already taken,
    // used to be dropped here without a trace. The API no longer produces either,
    // but rows written before that fix still exist, so place the strays in the
    // first free cell rather than let them vanish from the player's dock.
    const strays: SmartRotomAppExtended[] = []
    sortedApps.forEach((app) => {
      const position = app.order || 0
      if (position >= 0 && position < TOTAL_SLOTS && slots[position] === null) {
        slots[position] = app
      } else {
        strays.push(app)
      }
    })

    if (strays.length) {
      let cursor = 0
      for (const app of strays) {
        while (cursor < TOTAL_SLOTS && slots[cursor] !== null) cursor++
        if (cursor >= TOTAL_SLOTS) break
        slots[cursor] = app
      }
    }

    return slots
  }

  // Custom drag end handler for app functionality
  const onDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event

    if (!over || !active.data.current || !over.data.current) {
      return
    }

    const activeData = active.data.current
    const overData = over.data.current

    // Extract slot indices
    const activeSlotIndex = activeData.slotIndex
    const overSlotIndex = overData.slotIndex
    
    const activeApp = apps.find(app => (app.order || 0) === activeSlotIndex)
    const overApp = apps.find(app => (app.order || 0) === overSlotIndex)
    
    if (!activeApp) return

    let updatedApps = [...apps]
    
    if (overApp) {
      // Swap positions between two apps
      const activeIndex = updatedApps.findIndex(app => app.id === activeApp.id)
      const overIndex = updatedApps.findIndex(app => app.id === overApp.id)
      
      // Swap the order values
      updatedApps[activeIndex] = { ...activeApp, order: overSlotIndex }
      updatedApps[overIndex] = { ...overApp, order: activeSlotIndex }
    } else {
      // Moving to empty slot
      const activeIndex = updatedApps.findIndex(app => app.id === activeApp.id)
      updatedApps[activeIndex] = { ...activeApp, order: overSlotIndex }
    }

    // Create order update payload
    const orderUpdates = updatedApps.map(app => ({ 
      id: app.id, 
      order: app.order || 0 
    }))
    
    // Identity comes from the session — OrderAppDto carries no uuid.
    orderApps({ order: orderUpdates })

    setApps(updatedApps)
  }, [apps, setApps, orderApps])

  if (error) return <GridError message={t("loadError")} retryLabel={t("retry")} onRetry={onRetry} />
  if (loading) return <GridSkeleton label={t("loading")} />

  const gridSlots = createGridSlots()
  const slotIds = gridSlots.map((_, index) => `slot-${index}`)

  return (
    <DndContext 
      sensors={sensors}
      collisionDetection={COLLISION_STRATEGIES.custom}
      onDragStart={handleDragStart}
      onDragEnd={(event) => handleDragEnd(event, onDragEnd)}
    >
      <SortableContext items={slotIds} strategy={stablePositionStrategy}>
        <div className={`${GRID_CLASS} ${className || ''}`}>
          {gridSlots.map((app, index) => {
            const slot = <AppSlot id={`slot-${index}`} app={app} index={index} />
            if (!app || !animateEntry) return <div key={`slot-${index}`}>{slot}</div>
            // Filled cells fade up in reading order; empty cells never animate.
            const rank = Math.min(gridSlots.slice(0, index).filter(Boolean).length, 24)
            return (
              <motion.div
                key={`slot-${index}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: EASE_OUT, delay: rank * 0.018 }}
              >
                {slot}
              </motion.div>
            )
          })}
        </div>
      </SortableContext>

      {isSaving && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 border border-sr-line bg-sr-panel px-3 py-1.5 text-xs text-sr-txt-muted"
        >
          <Loading width={14} height={14} colorClass="border-sr-accent" />
          {t("updatingOrder")}
        </div>
      )}

      {/* Drag Overlay - matching PC page pattern */}
      <DragOverlay 
        dropAnimation={DROP_ANIMATIONS.none}
        modifiers={[liftOffCursor]}
      >
        {activeDragItem && activeDragItem.app && (
          <motion.div
            className="cursor-grabbing"
            initial={reduceMotion ? false : { scale: 1, rotate: 0 }}
            animate={reduceMotion ? { scale: 1, rotate: 0 } : { scale: 1.12, rotate: -3 }}
            transition={{ duration: 0.2 }}
          >
            <App app={activeDragItem.app} tone="lifted" />
          </motion.div>
        )}
      </DragOverlay>

      {/* Says what a drop will do. Visual only: dnd-kit already announces the drag
          to screen readers, so this stays out of the accessibility tree. */}
      {activeDragItem && !isSaving && (
        <div
          aria-hidden
          className="pointer-events-none fixed bottom-6 left-1/2 z-40 -translate-x-1/2 border-2 border-black bg-sr-panel px-4 py-2 text-sm font-semibold text-sr-txt shadow-[0_3px_0_rgba(0,0,0,0.35)]"
        >
          {t("dragHint")}
        </div>
      )}
    </DndContext>
  )
}

/** Placeholder plates, in the same cells and sizes as the real grid, gently pulsing. */
function GridSkeleton({ label }: { label: string }) {
  const [count, setCount] = useState(DEFAULT_COUNT)
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(COUNT_KEY))
      if (saved > 0 && saved <= TOTAL_SLOTS) setCount(saved)
    } catch {
      /* storage unavailable: keep the default */
    }
  }, [])
  return (
    <div role="status" aria-label={label} className={GRID_CLASS}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} aria-hidden className="m-auto mb-2 flex flex-col items-center motion-safe:animate-pulse">
          <AppPlate tone="ghost" className="h-[var(--app-icon,9rem)] w-[var(--app-icon,9rem)]" />
          <span className="mt-2 block h-[calc(var(--app-label,1.125rem)*0.7)] w-[calc(var(--app-icon,9rem)*0.55)] bg-white/40 shadow-[0_1.5px_0_rgba(0,0,0,0.35)]" />
        </div>
      ))}
    </div>
  )
}

/** The dock failed to load: say so on the wallpaper and offer a retry. */
function GridError({ message, retryLabel, onRetry }: { message: string; retryLabel: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 px-[3.5vw] pb-16">
      <p className="text-[clamp(1rem,1.35vw,1.625rem)] font-semibold text-ink text-shadow-border2">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={`border-2 border-black bg-sr-panel px-4 py-2 text-sm font-semibold text-sr-txt shadow-[0_3px_0_rgba(0,0,0,0.35)] transition-colors hover:border-sr-accent hover:text-sr-accent-bright ${SR_FOCUS_RING}`}
        >
          {retryLabel}
        </button>
      )}
    </div>
  )
}
