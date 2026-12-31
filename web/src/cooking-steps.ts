import type { Note, Recipe, Step } from "server";

/** A step as cooking mode shows it, one at a time. */
export interface CookingStep {
  step: Step;
  section: string | null;
  /** How many steps the section has. */
  sectionSteps: number;
  /** The notes between this step and the next one, even if a section starts in between. */
  notes: Note[];
}

/** The steps of all sections. Notes before the first step belong to that step. */
export function listCookingSteps({ sections }: Recipe): CookingStep[] {
  const steps: CookingStep[] = [];
  const firstNotes: Note[] = [];
  for (const { name, blocks } of sections) {
    const sectionSteps = blocks.filter((block) => block.type === "step").length;
    for (const block of blocks) {
      if (block.type === "note") (steps.at(-1)?.notes ?? firstNotes).push(block);
      else steps.push({ step: block, section: name, sectionSteps, notes: [] });
    }
  }
  steps[0]?.notes.unshift(...firstNotes);
  return steps;
}
