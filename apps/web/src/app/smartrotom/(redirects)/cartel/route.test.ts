import { NextRequest } from "next/server"
import { describe, expect, it } from "vitest"
import { GET } from "./route"

describe("SmartRotom cartel image", () => {
  it("renders a shared highway sign as a PNG in the Node runtime", async () => {
    const response = await GET(
      new NextRequest("http://localhost/smartrotom/cartel?tipo=nacional&via=N-5&dest1=Badajoz&dist1=45&dir1=left"),
    )
    const png = Buffer.from(await response.arrayBuffer())

    expect(response.headers.get("content-type")).toBe("image/png")
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a")
    expect(png.readUInt32BE(16)).toBe(500)
    expect(png.readUInt32BE(20)).toBe(300)
  })
})
