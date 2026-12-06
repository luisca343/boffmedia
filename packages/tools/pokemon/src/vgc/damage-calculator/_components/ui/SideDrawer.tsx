"use client"

import * as React from "react"
import { Icon, Modal, type IconName } from "@boffmedia/ui"

// right-side drawer (saved teams, edit slot): the shared modal side sheet
// (scrim, focus trap, Escape, named close).
export function SideDrawer({
  title,
  icon,
  onClose,
  closeLabel: _closeLabel, // Modal names its own close button
  children,
}: {
  title: string
  icon?: IconName
  onClose: () => void
  closeLabel?: string
  children: React.ReactNode
}) {
  return (
    <Modal
      open
      onClose={onClose}
      placement="end"
      title={
        <span className="inline-flex items-center gap-2.5">
          {icon && <Icon name={icon} size={17} />}
          <span>{title}</span>
        </span>
      }
      bodyClassName="px-[1.125rem] py-4"
    >
      {children}
    </Modal>
  )
}
