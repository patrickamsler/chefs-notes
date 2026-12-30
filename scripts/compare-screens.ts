// Compares how the app looks now with the design pictures, or with an earlier commit:
//
//   npm run screens
//   npm run screens -- main
//
// Writes the reference, the app and their differences side by side to screens/. Needs Google
// Chrome. An earlier commit is built with the packages that are installed now.
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type Browser, chromium, type Page } from "@playwright/test";

interface Screen {
  /** As in docs/design/screens. A name that isn't there is only compared between commits. */
  name: string;
  address: string;
  /** What the API answers in place of the server, for states the sample recipes don't have. */
  answer?: { status: number; json: unknown };
}

const SCREENS: Screen[] = [
  { name: "01-home", address: "/" },
  { name: "02-folder", address: "/folders/Asian" },
  { name: "03-folder-with-subfolder", address: "/folders/Italian" },
  { name: "06-recipe", address: "/recipes/Italian/Late-Summer Panzanella.cook" },
  { name: "07-recipe-no-photo", address: "/recipes/Asian/Teriyaki Salmon Bowl.cook" },
  { name: "09-recipe-minimal", address: "/recipes/Basics/Sauces/Teriyaki Sauce.cook" },
  {
    name: "15-empty-folder",
    address: "/",
    answer: { status: 200, json: { path: "", directory: "/srv/recipes", folders: [], recipes: [], recipeCount: 0 } },
  },
  { name: "16-file-error", address: "/recipes/Basics/Vegetable Stock.cook" },
  {
    name: "17-folder-unreadable",
    address: "/",
    answer: { status: 503, json: { error: "unreadable-recipe-directory", directory: "/srv/recipes" } },
  },
  { name: "faulty-recipe-card", address: "/folders/Basics" },
  { name: "page-not-found", address: "/unknown" },
];

/** `scale` is that of the design pictures. */
const LAYOUTS = [
  { name: "desktop", width: 1280, scale: 1 },
  { name: "mobile", width: 390, scale: 2 },
];
const THEMES = ["light", "dark"] as const;

const ROOT = resolve(import.meta.dirname, "..");
const OUTPUT = join(ROOT, "screens");
const commit = process.argv[2];
const temporary = mkdtempSync(join(tmpdir(), "chefs-notes-screens-"));
const servers: ChildProcess[] = [];

try {
  rmSync(OUTPUT, { recursive: true, force: true });
  mkdirSync(OUTPUT);
  const [now, earlier] = await Promise.all([
    startApp(ROOT),
    commit === undefined ? undefined : startApp(checkOut(commit, join(temporary, "app"))),
  ]);
  const browser = await chromium.launch({ channel: "chrome" });
  const variants = LAYOUTS.flatMap((layout) => THEMES.map((theme) => ({ layout, theme })));
  const results = await Promise.all(variants.map((variant) => compareAll(browser, variant, now, earlier)));
  await browser.close();

  const lines = results.flat().sort();
  console.log(lines.join("\n") || "Nothing differs.");
  console.log(`\nPictures (reference, app, differences): ${OUTPUT}`);
  // The design shows parts that are yet to be built, so only commits are expected to be equal.
  if (commit !== undefined && lines.length > 0) process.exitCode = 1;
} finally {
  for (const server of servers) server.kill();
  rmSync(temporary, { recursive: true, force: true });
}

/** Returns a line for every screen that differs. */
async function compareAll(
  browser: Browser,
  { layout, theme }: { layout: (typeof LAYOUTS)[number]; theme: (typeof THEMES)[number] },
  now: string,
  earlier: string | undefined,
): Promise<string[]> {
  const context = await browser.newContext({ deviceScaleFactor: layout.scale, colorScheme: theme });
  const page = await context.newPage();
  const lines: string[] = [];
  for (const screen of SCREENS) {
    const name = `${screen.name}--${layout.name}-${theme}`;
    const picture = join(ROOT, "docs/design/screens", `${name}.png`);
    const design = existsSync(picture) ? readFileSync(picture) : undefined;
    if (earlier === undefined && !design) continue;

    // The pictures show whole pages, but the app only scrolls inside the window.
    const height = design ? Math.ceil(readHeight(design) / layout.scale) : 1000;
    await page.setViewportSize({ width: layout.width, height });
    const reference = earlier === undefined ? design! : await takePicture(page, earlier, screen);
    const app = await takePicture(page, now, screen);
    if (reference.equals(app)) continue;

    const { share, comparison } = await compare(page, reference, app);
    if (share === 0) continue;
    writeFileSync(join(OUTPUT, `${name}.png`), Buffer.from(comparison, "base64"));
    lines.push(`${name}: ${(share * 100).toFixed(2)} % differs`);
  }
  await context.close();
  return lines;
}

async function takePicture(page: Page, origin: string, { address, answer }: Screen): Promise<Buffer> {
  await page.unrouteAll();
  if (answer) await page.route("**/api/**", (route) => route.fulfill(answer));
  await page.goto(origin + encodeURI(address));
  await page.waitForSelector("h1");
  // Without this, photos that aren't decoded yet show up as differences.
  await page.evaluate(async () => {
    const images = [...document.images];
    for (const image of images) Object.assign(image, { loading: "eager", decoding: "sync" });
    await Promise.all([document.fonts.ready, ...images.map((image) => image.decode())]);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  return page.screenshot({ animations: "disabled" });
}

/** Compares in the browser, which can read pictures without another package. */
async function compare(page: Page, reference: Buffer, app: Buffer): Promise<{ share: number; comparison: string }> {
  await page.goto("about:blank");
  return page.evaluate(
    async (sources) => {
      const images = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = `data:image/png;base64,${source}`;
          await image.decode();
          return image;
        }),
      );
      const width = Math.max(...images.map((image) => image.width));
      const height = Math.max(...images.map((image) => image.height));
      const canvas = document.createElement("canvas");
      Object.assign(canvas, { width: width * 3, height });
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      images.forEach((image, index) => context.drawImage(image, index * width, 0));

      const [a, b] = images.map((_, index) => context.getImageData(index * width, 0, width, height).data);
      const marks = context.createImageData(width, height);
      let count = 0;
      for (let index = 0; index < marks.data.length; index += 4) {
        // Ignores rounding in the colours, which no one can see.
        const differs = [0, 1, 2, 3].some((channel) => Math.abs(a![index + channel]! - b![index + channel]!) > 4);
        if (differs) count++;
        marks.data.set(differs ? [255, 0, 0, 255] : [255, 255, 255, 255], index);
      }
      context.putImageData(marks, width * 2, 0);
      return { share: count / (width * height), comparison: canvas.toDataURL("image/png").split(",")[1]! };
    },
    [reference.toString("base64"), app.toString("base64")],
  );
}

/** The height in the header of a PNG file. */
function readHeight(png: Buffer): number {
  return png.readUInt32BE(20);
}

/** Copies a commit to a directory, without touching the working tree. */
function checkOut(commit: string, directory: string): string {
  mkdirSync(directory);
  const archive = join(temporary, "app.tar");
  execFileSync("git", ["archive", "--output", archive, commit], { cwd: ROOT });
  execFileSync("tar", ["-xf", archive, "-C", directory]);

  // The packages are those of today, but the workspaces must be those of the commit.
  const modules = join(directory, "node_modules");
  mkdirSync(modules);
  for (const name of readdirSync(join(ROOT, "node_modules"))) {
    const workspace = join(directory, name);
    symlinkSync(
      existsSync(join(workspace, "package.json")) ? workspace : join(ROOT, "node_modules", name),
      join(modules, name),
    );
  }
  return directory;
}

/** Builds the app in this directory and serves it with the sample recipes. Returns its origin. */
async function startApp(directory: string): Promise<string> {
  await run("npx", ["vite", "build", "--logLevel", "warn"], join(directory, "web"));
  const port = await findFreePort();
  const env = { ...process.env, RECIPES_DIR: join(ROOT, "test-data/design"), PORT: String(port) };
  const server = spawn(process.execPath, ["server/src/main.ts"], {
    cwd: directory,
    env,
    stdio: ["ignore", "ignore", "inherit"],
  });
  servers.push(server);

  const origin = `http://localhost:${port}`;
  for (let attempt = 0; attempt < 100 && server.exitCode === null; attempt++) {
    if (
      await fetch(origin).then(
        (response) => response.ok,
        () => false,
      )
    )
      return origin;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`The app in ${directory} doesn't start`);
}

function run(command: string, args: string[], cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    spawn(command, args, { cwd, stdio: "inherit" })
      .once("error", reject)
      .once("exit", (code) =>
        code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} failed in ${cwd}`)),
      );
  });
}

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer().once("error", reject);
    probe.listen(0, () => {
      const address = probe.address();
      probe.close(() => (typeof address === "object" && address ? resolve(address.port) : reject(address)));
    });
  });
}
