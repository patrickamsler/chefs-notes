export type ParseResult = { ok: true; recipe: Recipe } | { ok: false; error: ParseError };

/** The only way a recipe can be faulty. `line` is where the block was opened. */
export interface ParseError {
  kind: "unclosed-information-block";
  line: number;
}

export interface Recipe {
  informationBlock: InformationBlock | null;
  /** Sections, steps and notes in the order they are written. */
  blocks: Block[];
  warnings: ParseWarning[];
}

/** The unread YAML between the `---` lines. */
export interface InformationBlock {
  text: string;
  /** Line of the file on which `text` starts, counted from 1. */
  line: number;
}

/** A skipped line in the old form `>> key: value`. */
export interface ParseWarning {
  kind: "deprecated-metadata";
  line: number;
  text: string;
}

export type Block = Section | Step | Note;

export interface Section {
  type: "section";
  name: string | null;
}

export interface Step {
  type: "step";
  items: StepItem[];
}

export interface Note {
  type: "note";
  runs: NoteRun[];
}

export type StepItem = Text | Ingredient | Cookware | Timer;

/** Hard breaks are kept as "\n". */
export interface Text {
  type: "text";
  value: string;
}

export interface Ingredient {
  type: "ingredient";
  /** For a recipe reference, the path as written, such as `./Sauces/Hollandaise`. */
  name: string;
  amount: Amount | null;
  preparation: string | null;
  optional: boolean;
  isRecipeReference: boolean;
}

export interface Cookware {
  type: "cookware";
  name: string;
  amount: Amount | null;
  optional: boolean;
}

/** Has a name, an amount or both. */
export interface Timer {
  type: "timer";
  name: string | null;
  amount: Amount | null;
}

export interface Amount {
  quantity: Quantity;
  unit: string | null;
  /** Marked with `=`: stays as written when the recipe is scaled. */
  fixed: boolean;
}

/** `text` is always the quantity as written, such as `1 1/2`. */
export type Quantity =
  | { type: "number"; text: string; value: number }
  | { type: "range"; text: string; start: number; end: number }
  | { type: "text"; text: string };

/** A piece of a note with the same formatting throughout. */
export interface NoteRun {
  value: string;
  strong: boolean;
  emphasis: boolean;
  /** The destination as written. It is untrusted input. */
  link: string | null;
}
