import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import type { Amount, Quantity, Recipe, StepItem } from "server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { answer, folder, openPage, recipe, step } from "../test-helpers.tsx";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** A stand-in for the browser's audio, which can block sound until a tap. */
const audio = { blocked: false, tones: 0 };

class FakeAudioContext {
  state = audio.blocked ? "suspended" : "running";
  currentTime = 0;
  destination = {};
  async resume() {
    if (audio.blocked) return new Promise<void>(() => {});
    this.state = "running";
  }
  createGain() {
    return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: (target: unknown) => target };
  }
  createOscillator() {
    return {
      frequency: { value: 0 },
      connect: (target: unknown) => target,
      start: () => audio.tones++,
      stop() {},
    };
  }
}

beforeEach(() => {
  answer("/api/folders", folder());
  Object.assign(audio, { blocked: false, tones: 0 });
  vi.stubGlobal("AudioContext", FakeAudioContext);
  // Time also passes by itself, which the tests need to wait for a page.
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date("2026-01-01T12:00:00Z") });
});

afterEach(() => {
  vi.useRealTimers();
});

const number = (value: number): Quantity => ({ type: "number", text: String(value), value });
const range = (start: number, end: number): Quantity => ({ type: "range", text: `${start}-${end}`, start, end });
const words = (text: string): Quantity => ({ type: "text", text });

function time(quantity: Quantity, unit: string | null = "minutes"): StepItem {
  const amount: Amount = { quantity, unit, fixed: false };
  return { type: "timer", name: null, amount };
}

const salad: Partial<Recipe> = {
  path: "Salad.cook",
  title: "Panzanella",
  sections: [
    { name: "Bread", blocks: [step([time(range(8, 10))])] },
    { name: "Dressing", blocks: [step([time(number(10))])] },
  ],
};

async function openCooking(changes: Partial<Recipe> = salad): Promise<void> {
  const opened = recipe(changes);
  answer(`/api/recipes/${opened.path}`, opened);
  openPage(`/recipes/${opened.path}`);
  click(await screen.findByRole("button", { name: "Start cooking" }));
}

/** Opens the app again at the home page, with only what the browser has kept. */
async function reload(): Promise<void> {
  cleanup();
  openPage("/");
  await screen.findByRole("heading", { level: 1, name: "Recipes" });
}

const click = (target: string | HTMLElement) =>
  fireEvent.click(typeof target === "string" ? screen.getByRole("button", { name: target }) : target);
const pass = (duration: number) => act(() => vi.advanceTimersByTimeAsync(duration));
const tray = () => screen.queryByRole("region", { name: "Timers" });
/** The text of each timer, such as "Bread, step 18:00". */
const timers = () =>
  within(tray()!)
    .getAllByRole("button", { name: /^Go to/ })
    .map((button) => button.textContent);

test("a tapped time starts a timer, a range with the shorter time, and several run at once", async () => {
  await openCooking();
  expect(tray()).toBeNull();
  click("Start timer, 8–10 minutes");
  expect(timers()).toEqual(["Bread, step 18:00"]);

  await pass(1.5 * MINUTE);
  click("Next step");
  click("Start timer, 10 minutes");
  click("Start timer, 10 minutes");
  expect(timers()).toEqual(["Bread, step 16:30", "Dressing, step 110:00", "Dressing, step 110:00"]);
  await pass(5 * SECOND);
  expect(timers()).toEqual(["Bread, step 16:25", "Dressing, step 19:55", "Dressing, step 19:55"]);

  click(screen.getAllByRole("button", { name: "Remove timer" })[1]!);
  expect(timers()).toEqual(["Bread, step 16:25", "Dressing, step 19:55"]);
});

test.each([
  [number(20), "seconds", "0:20"],
  [number(1.5), "min", "1:30"],
  [number(2), "Hours", "2:00:00"],
  [range(1, 2), "h", "1:00:00"],
  [number(1), "day", "24:00:00"],
])("a time of %o %s starts at %s", async (quantity, unit, clock) => {
  await openCooking({ ...salad, sections: [{ name: null, blocks: [step([time(quantity, unit)])] }] });
  click(screen.getByRole("button", { name: /^Start timer/ }));
  // Without a section the recipe's title tells what the timer is for.
  expect(timers()).toEqual([`Panzanella, step 1${clock}`]);
});

test("a time that can't be measured is not a button", async () => {
  const items = [time(words("overnight"), null), time(number(3), "songs"), time(number(5), null), time(number(0))];
  await openCooking({ ...salad, sections: [{ name: null, blocks: [step(items)] }] });
  expect(screen.getByText(/overnight/)).toBeTruthy();
  expect(screen.getByText(/3 songs/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Start timer/ })).toBeNull();
});

test("a paused timer stands still until it is resumed", async () => {
  await openCooking();
  click("Start timer, 8–10 minutes");
  await pass(MINUTE);
  click("Pause timer");
  await pass(20 * MINUTE);
  expect(timers()).toEqual(["Bread, step 17:00"]);
  click("Resume timer");
  await pass(MINUTE);
  expect(timers()).toEqual(["Bread, step 16:00"]);
});

test("timers run on other pages, and tapping one opens cooking mode at its step", async () => {
  await openCooking();
  click("Next step");
  click("Start timer, 10 minutes");

  // In cooking mode it only changes the step.
  click("Previous");
  click("Go to Dressing, step 1");
  expect(screen.getByRole("heading", { level: 2, name: "Dressing" })).toBeTruthy();

  click("Exit cooking mode");
  await screen.findByRole("heading", { level: 1, name: "Panzanella" });
  expect(timers()).toHaveLength(1);
  click("Go to Dressing, step 1");
  expect(screen.getByRole("heading", { level: 2, name: "Dressing" })).toBeTruthy();
  click("Exit cooking mode");
  await screen.findByRole("heading", { level: 1, name: "Panzanella" });

  fireEvent.click(screen.getByRole("link", { name: /all recipes/ }));
  await screen.findByRole("heading", { level: 1, name: "Recipes" });
  await pass(2 * MINUTE);
  expect(timers()[0]).toMatch(/^Dressing, step 1(8:00|7:59)$/);
  click("Go to Dressing, step 1");
  expect(await screen.findByRole("heading", { level: 2, name: "Dressing" })).toBeTruthy();
  click("Exit cooking mode");
  expect(await screen.findByRole("heading", { level: 1, name: "Panzanella" })).toBeTruthy();
});

test("a timer of a step that is gone opens the last step of the recipe", async () => {
  const steps = [1, 2, 3, 4, 5].map((minutes, index) => step([time(number(minutes))], { number: index + 1 }));
  await openCooking({ ...salad, sections: [{ name: null, blocks: steps }] });
  for (let i = 1; i < 5; i++) click("Next step");
  click("Start timer, 5 minutes");

  answer("/api/recipes/Salad.cook", recipe({ ...salad, sections: [{ name: null, blocks: steps.slice(0, 3) }] }));
  await reload();
  click("Go to Panzanella, step 5");
  expect(await screen.findByText("Step 3 of 3")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Finish" })).toBeTruthy();
  click("Previous");
  expect(screen.getByText("Step 2 of 3")).toBeTruthy();
});

test("a finished timer rings once and stays until it is removed", async () => {
  await openCooking();
  click("Start timer, 8–10 minutes");
  await pass(8 * MINUTE - 2 * SECOND);
  expect(audio.tones).toBe(0);
  await pass(3 * SECOND);
  expect(timers()).toEqual(["Bread, step 1 is done0:00"]);
  expect(screen.queryByRole("button", { name: "Pause timer" })).toBeNull();
  const { tones } = audio;
  expect(tones).toBeGreaterThan(0);

  await pass(10 * MINUTE);
  await reload();
  await pass(MINUTE);
  expect(timers()).toEqual(["Bread, step 1 is done0:00"]);
  expect(audio.tones).toBe(tones);

  click("Remove timer");
  expect(tray()).toBeNull();
  await reload();
  expect(tray()).toBeNull();
});

test("a timer finishes without sound if the browser blocks it or has none", async () => {
  audio.blocked = true;
  await openCooking();
  click("Start timer, 8–10 minutes");
  await pass(9 * MINUTE);
  expect(timers()).toEqual(["Bread, step 1 is done0:00"]);
  expect(audio.tones).toBe(0);
  click("Remove timer");

  cleanup();
  vi.stubGlobal("AudioContext", undefined);
  await openCooking();
  click("Start timer, 8–10 minutes");
  await pass(9 * MINUTE);
  expect(timers()).toEqual(["Bread, step 1 is done0:00"]);
});

test("running, paused and finished timers are right after a reload", async () => {
  await openCooking();
  click("Start timer, 8–10 minutes");
  click("Pause timer");
  click("Start timer, 8–10 minutes");
  click("Next step");
  click("Start timer, 10 minutes");
  cleanup();
  await vi.advanceTimersByTimeAsync(9 * MINUTE);

  await reload();
  await pass(0);
  expect(timers()).toEqual(["Bread, step 18:00", "Bread, step 1 is done0:00", expect.stringMatching(/1(1:00|0:59)$/)]);
  expect(screen.getAllByRole("button", { name: "Resume timer" })).toHaveLength(1);
});

test("timers changed in another tab are taken over", async () => {
  await openCooking();
  click("Start timer, 8–10 minutes");
  localStorage.removeItem("timers");
  fireEvent(window, new StorageEvent("storage", { key: "timers" }));
  expect(tray()).toBeNull();
});

/** Lets another tab finish the only timer, just before this one would. */
function finishInOtherTab(hasRung: boolean): void {
  const [{ endsAt, ...timer }] = JSON.parse(localStorage.getItem("timers")!);
  localStorage.setItem("timers", JSON.stringify([{ ...timer, state: "done" }]));
  if (hasRung) localStorage.setItem("timer-rung", String(endsAt));
  fireEvent(window, new StorageEvent("storage", { key: "timers" }));
}

test("a timer that another tab finished rings here only if it hasn't rung there", async () => {
  await openCooking();
  click("Start timer, 8–10 minutes");
  finishInOtherTab(true);
  await pass(2 * SECOND);
  expect(timers()).toEqual(["Bread, step 1 is done0:00"]);
  expect(audio.tones).toBe(0);
  click("Remove timer");

  click("Start timer, 8–10 minutes");
  finishInOtherTab(false);
  await pass(2 * SECOND);
  expect(audio.tones).toBeGreaterThan(0);
});

test("timers work without storage, and kept data that isn't valid is ignored", async () => {
  localStorage.setItem("timers", '[{"id":1},null]');
  await reload();
  expect(tray()).toBeNull();
  localStorage.setItem("timers", "{");
  await reload();
  expect(tray()).toBeNull();
  cleanup();

  const blocked = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked, clear() {} });
  await openCooking();
  click("Start timer, 8–10 minutes");
  expect(timers()).toEqual(["Bread, step 18:00"]);
});
