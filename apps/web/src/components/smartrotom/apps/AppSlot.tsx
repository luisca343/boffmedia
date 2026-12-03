import { memo } from 'react'
import { RotomApp as SmartRotomApp } from "@boffmedia/shared"
import { App, AppPlate } from "./App"
import { motion, useReducedMotion } from "framer-motion"
import { useSortable } from '@dnd-kit/sortable'
import { useDndContext } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'

interface AppSlotProps {
  id: string
  app: SmartRotomApp | null
  index: number
  isSelected?: boolean
  onClick?: () => void
}

const AppSlot = memo(function AppSlot({ 
  id,
  app, 
  index,
  isSelected = false,
  onClick
}: AppSlotProps) {
  const reduceMotion = useReducedMotion()
  // Any drag in progress, not just this slot's: empty cells show as sockets then.
  const { active } = useDndContext()
  const dragging = active !== null

  // Setup dnd-kit sortable - matching PokemonSlot pattern
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    isOver
  } = useSortable({
    id,
    data: {
      type: 'app',
      slotIndex: index,
      app
    },
    disabled: !app // Only allow dragging if there's an app
  })

  const style = {
    transform: isDragging ? 'none' : CSS.Transform.toString(transform),
    transition: isDragging ? 'none' : transition,
  }

  // The wrapper must not be a tab stop or a second "button" around the app link:
  // the link is the one focus stop, and (via setActivatorNodeRef) also the keyboard
  // drag activator — Space picks the app up, Enter opens it (see AppGrid sensors).
  const { role: _role, tabIndex: _tabIndex, "aria-describedby": describedBy, "aria-roledescription": _rd, ...wrapperAttrs } = attributes

  // Empty cell: invisible at rest; while dragging it shows as a dashed socket, and
  // the one under the pointer turns orange. Same plate shape, so the target is exact.
  if (!app) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        {...wrapperAttrs}
        {...listeners}
      >
        <div className="flex flex-col items-center justify-center m-auto mb-2">
          {dragging ? (
            <AppPlate
              tone={isOver ? "socketOver" : "socket"}
              className={`w-[var(--app-icon,9rem)] h-[var(--app-icon,9rem)] transition-transform duration-150 ${isOver ? "scale-105" : ""}`}
            />
          ) : (
            <div className="w-[var(--app-icon,9rem)] h-[var(--app-icon,9rem)]" />
          )}
          {/* Keeps the cell as tall as a filled one (label line). */}
          <p aria-hidden className="text-transparent text-center text-[length:var(--app-label,1.125rem)] mt-2">
            &nbsp;
          </p>
        </div>
      </div>
    )
  }

  const tone = isDragging ? "origin" : isOver ? "target" : isSelected ? "target" : "idle"

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...wrapperAttrs}
      {...listeners}
    >
      <motion.div
        className="cursor-grab active:cursor-grabbing flex items-center justify-center"
        onClick={onClick}
        // Framer owns this element's transform, so the swap-target bump goes through it.
        animate={{ scale: isOver && !isDragging && !reduceMotion ? 1.05 : 1 }}
        whileHover={reduceMotion || dragging ? undefined : { y: -3 }}
        whileTap={reduceMotion ? undefined : { scale: 0.95 }}
        transition={{ duration: 0.2 }}
      >
        <div className="w-full h-full flex items-center justify-center">
          <App app={app} tone={tone} linkRef={setActivatorNodeRef} linkAriaDescribedBy={describedBy} />
        </div>
      </motion.div>
    </div>
  )
})

export default AppSlot