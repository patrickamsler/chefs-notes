// Runs the API and the frontend together. Both pick up changes to the code.
import { spawn } from "node:child_process";
import { resolve } from "node:path";

const env = { ...process.env, RECIPES_DIR: resolve(process.env.RECIPES_DIR || "test-data/design") };

const children = [
  spawn(process.execPath, ["--watch", "--watch-preserve-output", "src/main.ts", "--api-docs"], {
    cwd: "server",
    env,
    stdio: "inherit",
  }),
  spawn("npx", ["vite"], { cwd: "web", env, stdio: "inherit" }),
];

// Neither is of use alone, so the end of one ends the other.
for (const child of children) {
  child.once("exit", (code) => {
    for (const other of children) other.kill();
    process.exitCode ||= code ?? 0;
  });
}
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => children.forEach((child) => child.kill()));
}
