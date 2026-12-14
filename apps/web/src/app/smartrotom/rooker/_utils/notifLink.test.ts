import { describe, expect, it } from "vitest"
import { notifLink } from "./notifLink"

describe("notifLink", () => {
  it("turns the old profile path into the profile column", () => {
    expect(notifLink("/smartrotom/rooker/perfil/leya_neko")).toBe("/smartrotom/rooker/leya_neko")
    expect(notifLink("/smartrotom/rooker/perfil/leya_neko/")).toBe("/smartrotom/rooker/leya_neko")
  })

  it("turns a trino path into the pane on the current column", () => {
    expect(notifLink("/smartrotom/rooker/trino/12", "/smartrotom/rooker/notificaciones")).toBe(
      "/smartrotom/rooker/notificaciones?p=t:12",
    )
    expect(notifLink("/smartrotom/rooker/trino/12")).toBe("/smartrotom/rooker?p=t:12")
  })

  it("leaves foreign and unknown links alone", () => {
    expect(notifLink("/smartrotom/chatapp")).toBe("/smartrotom/chatapp")
    expect(notifLink("https://example.com/x")).toBe("https://example.com/x")
    expect(notifLink("/smartrotom/rooker/trino/abc")).toBe("/smartrotom/rooker/trino/abc")
    expect(notifLink("/smartrotom/rooker/perfil/")).toBe("/smartrotom/rooker/perfil/")
  })
})
