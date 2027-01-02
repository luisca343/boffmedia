// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { setLocale } from "../../i18n"
import { ImageViewer } from "./ImageViewer"

const images = ["a", "b", "c", "d", "e"].map((id) => ({ id, title: `${id}.png` }))
const load = vi.fn(async (id: string): Promise<string | null> => `data:${id}`)
const onClose = vi.fn()

function Host({ start, list = images }: { start: number; list?: typeof images }) {
  const [index, setIndex] = useState(start)
  return (
    <ImageViewer
      images={list}
      index={index}
      initialSrc={`data:${list[start].id}`}
      load={load}
      onIndexChange={setIndex}
      onClose={onClose}
    />
  )
}

const shown = () => screen.queryByRole("img")?.getAttribute("src")
const press = (key: string, init = {}) => fireEvent.keyDown(document.body, { key, ...init })

describe("ImageViewer", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    load.mockImplementation(async (id) => `data:${id}`)
    setLocale("es")
  })
  afterEach(cleanup)

  it("steps with the buttons and shows the position", async () => {
    render(<Host start={1} />)
    expect(shown()).toBe("data:b")
    expect(screen.getByText("2 / 5")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "Imagen siguiente" }))
    await waitFor(() => expect(shown()).toBe("data:c"))
    fireEvent.click(screen.getByRole("button", { name: "Imagen anterior" }))
    await waitFor(() => expect(shown()).toBe("data:b"))
  })

  it("steps with the keyboard, jumps to the ends and stops there", async () => {
    render(<Host start={0} />)
    press("ArrowLeft")
    expect(screen.getByText("1 / 5")).toBeTruthy()
    press("ArrowRight")
    expect(screen.getByText("2 / 5")).toBeTruthy()
    press("End")
    press("ArrowRight")
    expect(screen.getByText("5 / 5")).toBeTruthy()
    await waitFor(() => expect(shown()).toBe("data:e"))
    press("Home")
    expect(screen.getByText("1 / 5")).toBeTruthy()
    press("ArrowRight", { altKey: true })
    expect(screen.getByText("1 / 5")).toBeTruthy()
  })

  it("preloads only the neighbours, and skips the ones a held key runs past", async () => {
    render(<Host start={0} />)
    for (let i = 0; i < 4; i++) press("ArrowRight")
    await waitFor(() => expect(load.mock.calls.map(([id]) => id)).toEqual(["e", "d"]))
  })

  it("says so when an image is gone, and can still move on", async () => {
    load.mockImplementation(async (id) => (id === "b" ? null : `data:${id}`))
    render(<Host start={0} />)
    press("ArrowRight")
    expect(await screen.findByText("Imagen no disponible")).toBeTruthy()
    press("ArrowRight")
    await waitFor(() => expect(shown()).toBe("data:c"))
  })

  it("offers no arrows for a single image and closes on Escape", () => {
    render(<Host start={0} list={images.slice(0, 1)} />)
    expect(screen.queryByRole("button", { name: "Imagen siguiente" })).toBeNull()
    press("Escape")
    expect(onClose).toHaveBeenCalledOnce()
  })
})
