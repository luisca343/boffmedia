// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement as h } from "react"
import { NextIntlClientProvider } from "next-intl"
import { afterEach, expect, it, vi } from "vitest"
import es from "../../../../locales/es/smartrotom/common.json"
import en from "../../../../locales/en/smartrotom/common.json"
import { RewardBanner, RewardNotice, type Notice } from "./RewardNotice"
import { ModalShell } from "../behavior/ModalShell"
import { MyApps } from "./MyApps"
import type { OwnedApp } from "./useOwnedApps"

const mock = vi.hoisted(() => ({ rows: [] as OwnedApp[], toggle: vi.fn() }))
vi.mock("./useOwnedApps", () => ({
  useOwnedApps: () => ({ apps: { data: mock.rows, isSuccess: true }, change: {}, toggle: mock.toggle }),
}))
vi.mock("@/components/smartrotom/theme/useRotomTheme", () => ({ useRotomMode: () => "dark" }))
vi.mock("./Plate", () => ({ Plate: () => null }))
vi.mock("@boffmedia/ui", () => ({ Check: () => null, X: () => null }))
vi.mock("@/components/ui/navigation/Link", () => ({ InternalLink: "a" }))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  mock.toggle.mockReset()
})
const pc = { id: 88, name: "PC", url: "pc", clave: "pc", installed: 0, essential: false, slot: null }
const full: OwnedApp[] = Array.from({ length: 48 }, (_, slot) => ({
  ...pc,
  id: slot,
  name: slot === 0 ? "Misiones" : "App " + slot,
  clave: "a" + slot,
  installed: 1,
  slot,
  essential: slot === 0,
}))
const notice: Notice = {
  id: 8,
  type: "misiones",
  title: "Mission",
  body: "PC",
  userUuid: "u",
  isRead: 0,
  createdAt: new Date().toISOString(),
  premios: [{ app: "pc", estado: "sin_sitio", name: "PC", url: "pc" }],
}
const props = { notice, onRead: vi.fn(), onApps: vi.fn() }
function ui(child: ReturnType<typeof h>, locale = "es") {
  return h(NextIntlClientProvider, {
    locale,
    messages: locale === "es" ? es : en,
    timeZone: "UTC",
    children: child,
  })
}

it("keeps the PC in place while freeing a slot, protects essentials and permits installation", () => {
  mock.rows = [...full, pc]
  const panel = () => ui(h(MyApps, { uuid: "u", focusRequest: 0 }))
  const view = render(panel())
  expect(screen.getByText("48 de 48 huecos")).toBeTruthy()
  expect(screen.queryByLabelText("Quitar Misiones")).toBeNull()
  const install = screen.getByLabelText("Instalar PC")
  fireEvent.click(install)
  expect(mock.toggle).not.toHaveBeenCalled()
  mock.rows = mock.rows.map((a) => (a.id === 1 ? { ...a, installed: 0, slot: null } : a))
  view.rerender(panel())
  expect(screen.getByText("Ya hay sitio")).toBeTruthy()
  expect(screen.getByLabelText("Instalar PC")).toBe(install)
  fireEvent.click(install)
  expect(mock.toggle).toHaveBeenCalledWith(pc)
})
it("updates the bell action after installation and distinguishes prior ownership", () => {
  const view = render(ui(h(RewardNotice, { ...props, owned: [...full, pc] })))
  fireEvent.click(screen.getByText("Hacer sitio"))
  expect(props.onApps).toHaveBeenCalledOnce()
  view.rerender(ui(h(RewardNotice, { ...props, owned: [{ ...pc, installed: 1 }] }), "en"))
  expect(screen.getByText("Open PC")).toBeTruthy()
  const prior: Notice = { ...notice, premios: [{ ...notice.premios![0], estado: "ya_tenido" }] }
  view.rerender(ui(h(RewardNotice, { ...props, notice: prior })))
  expect(screen.getByText(/Ya tenías PC/)).toBeTruthy()
  expect(screen.queryByText(/Has conseguido/)).toBeNull()
})
it("pauses the ten-second banner during hover", () => {
  vi.useFakeTimers()
  const close = vi.fn()
  render(ui(h(RewardBanner, { ...props, below: false, close })))
  const banner = screen.getByRole("status")
  act(() => {
    vi.advanceTimersByTime(6000)
  })
  fireEvent.mouseEnter(banner)
  act(() => {
    vi.advanceTimersByTime(12000)
  })
  expect(close).not.toHaveBeenCalled()
  fireEvent.mouseLeave(banner)
  act(() => {
    vi.advanceTimersByTime(4100)
  })
  expect(close).toHaveBeenCalledOnce()
})

it("keeps the generic fallback for older notices and separates mixed awards", () => {
  const view = render(ui(h(RewardNotice, { ...props, notice: { ...notice, premios: undefined } })))
  expect(screen.getByText("Mission")).toBeTruthy()
  expect(screen.queryByRole("button")).toBeNull()
  const mixed: Notice = {
    ...notice,
    premios: [
      { app: "notas", estado: "concedido", name: "Notas", url: "notas" },
      { app: "mapa", estado: "ya_tenido", name: "Mapa", url: "mapa" },
      notice.premios![0],
    ],
  }
  view.rerender(ui(h(RewardNotice, { ...props, notice: mixed })))
  expect(screen.getByText("Has conseguido Notas y PC")).toBeTruthy()
  expect(screen.queryByText(/Mapa/)).toBeNull()
  expect(screen.getByText("Hacer sitio")).toBeTruthy()
})

it("keeps the settings dialog open when Escape dismisses the banner above it", () => {
  const close = vi.fn()
  const closeSettings = vi.fn()
  render(
    ui(
      h(
        "div",
        {},
        h(ModalShell, {
          onClose: closeSettings,
          scope: "",
          label: "Ajustes",
          scrimClassName: "z-50",
          children: h("button", {}, "Salir"),
        }),
        h(RewardBanner, { ...props, below: true, close }),
      ),
    ),
  )
  const dialog = screen.getByRole("dialog")
  const banner = screen.getByRole("status")
  expect(banner.closest("[data-theme]")?.getAttribute("data-theme")).toBe("dark")
  expect(banner.classList.contains("bottom-4")).toBe(true)
  expect(dialog.contains(banner)).toBe(false)
  fireEvent.keyDown(dialog, { key: "Escape" })
  expect(close).toHaveBeenCalledOnce()
  expect(closeSettings).not.toHaveBeenCalled()
})
