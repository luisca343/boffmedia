import { memo } from 'react'
import { RotomApp as SmartRotomApp } from "@boffmedia/shared"
import { App } from "./App"
import { motion, useReducedMotion } from "framer-motion"
import { useSortable } from '@dnd-kit/sortable'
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

  // Empty slot - invisible by default, visible when dragging over
  if (!app) {
    return (
      <div 
        ref={setNodeRef} 
        style={style} 
        {...wrapperAttrs}
        {...listeners}
      >
        <div className="flex flex-col items-center justify-center m-auto hover:cursor-pointer mb-2">
          <div 
            className={`rounded-2xl flex items-center justify-center transition-colors duration-200 w-[var(--app-icon,9rem)] h-[var(--app-icon,9rem)] ${
              isOver
                ? 'border-2 border-dashed border-sr-accent-line bg-sr-accent-soft'
                : 'border-2 border-transparent'
            }`}
          />
          {/* Match the text height from filled apps - invisible spacer */}
          <p className="text-transparent text-center text-[length:var(--app-label,1.125rem)] mt-2">
            &nbsp;
          </p>
        </div>
      </div>
    )
  }

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      {...wrapperAttrs}
      {...listeners}
    >
      <motion.div
        className={`rounded-2xl cursor-grab active:cursor-grabbing flex items-center justify-center ${
          isOver
            ? 'ring-2 ring-sr-accent bg-sr-accent-soft'
            : isSelected
            ? 'ring-2 ring-sr-accent-bright'
            : ''
        } ${isDragging ? 'opacity-50' : ''}`}
        onClick={onClick}
        whileHover={reduceMotion ? undefined : { y: -2 }}
        whileTap={reduceMotion ? undefined : { scale: 0.95 }}
        transition={{ duration: 0.2 }}
      >
        <div className="w-full h-full flex items-center justify-center">
          <App app={app} linkRef={setActivatorNodeRef} linkAriaDescribedBy={describedBy} />
        </div>
      </motion.div>
    </div>
  )
})

export default AppSlot