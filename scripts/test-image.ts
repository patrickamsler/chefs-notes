// Starts a built Docker image with our sample recipes and checks that it answers over HTTP.
// Usage: npm run test:image -- <image> [platform], e.g. chefs-notes linux/arm/v7
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

// Long enough for a start under emulation.
const START_TIMEOUT = 60_000;

const [image, platform] = process.argv.slice(2);
if (!image) {
  console.error("Usage: npm run test:image -- <image> [platform]");
  process.exit(1);
}

const container = docker(
  "run",
  "--detach",
  ...(platform ? ["--platform", platform] : []),
  "--publish",
  "127.0.0.1::3000",
  "--volume",
  `${resolve("test-data/design")}:/recipes:ro`,
  image,
);

try {
  const address = `http://${docker("port", container, "3000/tcp")}`;
  await waitForAnswer(address);
  await expectText(`${address}/`, "<title>Chef’s Notes</title>");
  await expectText(`${address}/api/folders`, "Sunday Zopf");
  console.log(`${image} works${platform ? ` on ${platform}` : ""}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  console.error("Log of the container:");
  execFileSync("docker", ["logs", container], { stdio: "inherit" });
  process.exitCode = 1;
} finally {
  docker("rm", "--force", container);
}

function docker(...args: string[]): string {
  return execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
}

async function waitForAnswer(url: string) {
  const end = Date.now() + START_TIMEOUT;
  while (true) {
    try {
      await fetch(url, { signal: AbortSignal.timeout(5_000) });
      return;
    } catch {
      if (docker("inspect", "--format", "{{.State.Running}}", container) !== "true") {
        throw new Error("The container stopped.");
      }
      if (Date.now() > end) throw new Error(`No answer within ${START_TIMEOUT / 1000} seconds.`);
      await sleep(500);
    }
  }
}

async function expectText(url: string, text: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  const body = await response.text();
  if (!response.ok || !body.includes(text)) {
    throw new Error(`${url} answered ${response.status} without "${text}":\n${body}`);
  }
}
