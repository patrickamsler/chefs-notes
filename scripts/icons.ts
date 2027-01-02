// Makes the icon font of the app: only the icons in use, in the one style they are shown in.
// Needs HarfBuzz with FreeType, for example from `brew install harfbuzz`.
import { execFileSync } from "node:child_process";
import { ICON_NAMES } from "../web/src/components/shared/icon-names.ts";

const SOURCE = "node_modules/material-symbols/material-symbols-rounded.woff2";
const TARGET = "web/src/fonts/icons.ttf";
// FreeType can read WOFF2.
const LOADER = "--face-loader=ft";

const run = (command: string, ...args: string[]) => execFileSync(command, args, { encoding: "utf8" }).trim();

const glyphs = ICON_NAMES.map((name) => {
  const shaped = run("hb-shape", LOADER, "--no-positions", "--no-clusters", SOURCE, name).slice(1, -1);
  if (shaped.includes("|")) throw new Error(`Material Symbols has no icon "${name}".`);
  return shaped;
});

run(
  "hb-subset",
  LOADER,
  SOURCE,
  `--output-file=${TARGET}`,
  `--glyphs=${glyphs.join(",")}`,
  // An icon is a ligature of the letters of its name. Without closure, these letters don't bring in all other icons.
  `--text=${[...new Set(ICON_NAMES.join(""))].sort().join("")}`,
  "--no-layout-closure",
  "--variations=FILL=0,wght=400,GRAD=0,opsz=24",
);
