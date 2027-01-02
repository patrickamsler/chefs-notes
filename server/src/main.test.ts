import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, onTestFinished, test, vi } from "vitest";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

test("npm start reads a relative RECIPES_DIR from the root of the repo", async () => {
  const port = await findFreePort();
  const env = { ...process.env, RECIPES_DIR: "test-data/design", PORT: String(port) };
  // A process group of its own, so that npm and the server it starts can be ended together.
  const child = spawn("npm", ["start"], { cwd: ROOT, env, detached: true, stdio: "ignore" });
  onTestFinished(() => void process.kill(-child.pid!, "SIGTERM"));

  const response = await vi.waitFor(() => fetch(`http://localhost:${port}/api/folders`), 10_000);
  expect(await response.json()).toMatchObject({ directory: join(ROOT, "test-data/design"), recipeCount: 14 });
}, 15_000);

test.each([
  ["a missing RECIPES_DIR", { RECIPES_DIR: undefined }, "Set RECIPES_DIR"],
  ["an empty RECIPES_DIR", { RECIPES_DIR: "" }, "Set RECIPES_DIR"],
  ["a PORT that isn't a number", { PORT: "web" }, 'PORT must be a port number, not "web"'],
  ["a PORT that is too low", { PORT: "0" }, "PORT must be a port number"],
  ["a PORT that is too high", { PORT: "65536" }, "PORT must be a port number"],
])("the server stops with a clear message for %s", (_case, settings, message) => {
  const env = { ...process.env, RECIPES_DIR: "test-data/design", ...settings };
  const { status, stderr } = spawnSync("node", ["server/src/main.ts"], {
    cwd: ROOT,
    env,
    encoding: "utf8",
    timeout: 4000,
  });
  expect(stderr).toContain(message);
  expect(status).toBe(1);
});

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer().once("error", reject);
    probe.listen(0, () => {
      const address = probe.address();
      probe.close(() => (typeof address === "object" && address ? resolve(address.port) : reject(address)));
    });
  });
}
