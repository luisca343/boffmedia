import { describe, expect, it, vi } from "vitest";

vi.mock("@/config/env.public", () => ({ env: { NEXT_PUBLIC_API_URL: "https://api.test" } }));

import { parseOkEnvelope } from "./core";

describe("parseOkEnvelope", () => {
  it("reads a 204 with no body as a success without data", async () => {
    const res = new Response(null, { status: 204 });
    await expect(parseOkEnvelope(res)).resolves.toEqual({ statusCode: 204, success: true });
  });

  it("reads an ok response with an empty body as a success", async () => {
    const res = new Response("", { status: 200 });
    await expect(parseOkEnvelope(res)).resolves.toEqual({ statusCode: 200, success: true });
  });

  it("returns the JSON envelope unchanged when there is a body", async () => {
    const body = { statusCode: 200, success: true, data: { id: 1 } };
    const res = new Response(JSON.stringify(body), { status: 200 });
    await expect(parseOkEnvelope(res)).resolves.toEqual(body);
  });
});
