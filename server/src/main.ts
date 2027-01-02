import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "./http/server.ts";

const { RECIPES_DIR, PORT = "3000" } = process.env;

if (!RECIPES_DIR) stop("Set RECIPES_DIR to the directory that holds your recipes.");
const port = Number(PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) stop(`PORT must be a port number, not "${PORT}".`);

// Only the development server asks for the API doc page. Its packages are missing in production.
const beforeRoutes = process.argv.includes("--api-docs") ? (await import("./http/api-docs.ts")).addApiDocs : undefined;

const webDirectory = fileURLToPath(new URL("../../web/dist", import.meta.url));
const server = createServer({
  recipeDirectory: resolve(RECIPES_DIR),
  webDirectory: existsSync(webDirectory) ? webDirectory : undefined,
  logger: { level: "info" },
  beforeRoutes,
});

for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => void server.close());

try {
  await server.listen({ port, host: "0.0.0.0" });
} catch (error) {
  stop(`Can't start the server: ${error instanceof Error ? error.message : error}`);
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
