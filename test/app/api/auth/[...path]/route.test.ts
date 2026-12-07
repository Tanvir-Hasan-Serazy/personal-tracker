import { beforeEach, describe, expect, it, vi } from "vitest";

const { getHandler, postHandler } = vi.hoisted(() => ({
  getHandler: vi.fn(),
  postHandler: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({ auth: {} }));
vi.mock("better-auth/next-js", () => ({
  toNextJsHandler: () => ({ GET: getHandler, POST: postHandler }),
}));

import { POST } from "@/app/api/auth/[...path]/route";

describe("Better Auth route", () => {
  beforeEach(() => {
    getHandler.mockReset();
    postHandler.mockReset();
  });

  it("blocks direct public email sign-up requests", async () => {
    const response = await POST(
      new Request("http://localhost:3000/api/auth/sign-up/email", {
        method: "POST",
      }),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      error: "OWNER_SETUP_ONLY",
    });
    expect(postHandler).not.toHaveBeenCalled();
  });

  it("forwards other auth POST requests to Better Auth", async () => {
    const expectedResponse = new Response("ok", { status: 200 });
    postHandler.mockResolvedValue(expectedResponse);

    const request = new Request("http://localhost:3000/api/auth/sign-in/email", {
      method: "POST",
    });

    await expect(POST(request)).resolves.toBe(expectedResponse);
    expect(postHandler).toHaveBeenCalledWith(request);
  });
});
