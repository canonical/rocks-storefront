import { isHttpError } from "@sveltejs/kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./+server";

const fs = vi.hoisted(() => ({ readError: undefined as Error | undefined }));

vi.mock("node:fs/promises", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...original,
    readFile: (...args: Parameters<typeof original.readFile>) =>
      fs.readError ? Promise.reject(fs.readError) : original.readFile(...args),
  };
});

afterEach(() => {
  fs.readError = undefined;
});

async function getIcon(icon: string) {
  return await GET({ params: { icon } } as Parameters<typeof GET>[0]);
}

async function expect404(icon: string) {
  const error = await getIcon(icon).catch((e: unknown) => e);
  expect(isHttpError(error) && error.status).toBe(404);
}

describe("GET /icons/[icon]", () => {
  it("serves a Pragma icon as SVG", async () => {
    const response = await getIcon("checkmark.svg");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/svg+xml");
    expect(await response.text()).toContain('id="checkmark"');
  });

  it("returns 404 for an icon that does not exist", async () => {
    await expect404("not-a-real-icon.svg");
  });

  it("returns 404 for names outside the icons folder", async () => {
    await expect404("../package.json");
    await expect404("checkmark.png");
  });

  it("does not hide unexpected read errors as a missing icon", async () => {
    fs.readError = Object.assign(new Error("permission denied"), {
      code: "EACCES",
    });

    await expect(getIcon("checkmark.svg")).rejects.toThrow("permission denied");
  });
});
