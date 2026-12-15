/** Serves SVG icons from `@canonical/ds-assets` at `/icons/<name>.svg`. */
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

const ICON_NAME = /^[a-z0-9-]+\.svg$/;

const iconsDirectory = join(
  dirname(
    createRequire(import.meta.url).resolve("@canonical/ds-assets/package.json"),
  ),
  "icons",
);

export const GET: RequestHandler = async ({ params }) => {
  if (!ICON_NAME.test(params.icon)) error(404, "Icon not found");

  const icon = await readFile(join(iconsDirectory, params.icon)).catch(
    (e: NodeJS.ErrnoException) => {
      if (e.code === "ENOENT") error(404, "Icon not found");
      throw e;
    },
  );

  return new Response(icon, {
    headers: {
      "content-type": "image/svg+xml",
      "cache-control": "public, max-age=3600",
    },
  });
};
