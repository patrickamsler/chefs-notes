import { createContext, useContext, useSyncExternalStore } from "react";
import type { Amount } from "server";
import { TimerSound } from "./timer-sound.ts";

/** A countdown that the user started from a time in a step. */
export type Timer = {
  id: number;
  /** The path of the recipe. */
  recipe: string;
  /** Counted in the whole recipe, from 1. */
  step: number;
  /** Tells what the timer is for, such as "Bread, step 1". */
  label: string;
} & TimerState;

/** All times are in milliseconds. `endsAt` is a point in time, so a timer needs no ticking to be right. */
type TimerState = { state: "running"; endsAt: number } | { state: "paused"; left: number } | { state: "done" };

export function getTimeLeft(timer: Timer): number {
  if (timer.state === "done") return 0;
  return timer.state === "paused" ? timer.left : Math.max(0, timer.endsAt - Date.now());
}

const SECOND = 1000;
const UNITS: [name: RegExp, duration: number][] = [
  [/^s(?:ecs?|econds?)?$/i, SECOND],
  [/^m(?:ins?|inutes?)?$/i, 60 * SECOND],
  [/^h(?:rs?|ours?)?$/i, 60 * 60 * SECOND],
  [/^d(?:ays?)?$/i, 24 * 60 * 60 * SECOND],
];

/** How long a timer for this time runs: the shorter time of a range. Null if it isn't a time that can be measured. */
export function getTimerDuration(amount: Amount | null): number | null {
  if (amount === null || amount.unit === null || amount.quantity.type === "text") return null;
  const { quantity, unit } = amount;
  const unitDuration = UNITS.find(([name]) => name.test(unit.replace(/\.$/, "")))?.[1];
  const value = quantity.type === "range" ? Math.min(quantity.start, quantity.end) : quantity.value;
  return unitDuration !== undefined && value > 0 ? value * unitDuration : null;
}

const STORAGE_KEY = "timers";
/** The longest delay that `setTimeout` can take. */
const MAX_DELAY = 2 ** 31 - 1;

/** The timers of the whole app. They are kept in this browser. */
export class TimerStore {
  private timers = readSaved();
  private readonly sound = new TimerSound();
  private readonly listeners = new Set<() => void>();
  private stopWaiting = () => {};

  readonly getTimers = (): Timer[] => this.timers;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Finishes timers at their end, until the returned function is called. */
  run(): () => void {
    // Another tab has changed the timers.
    const onStorage = ({ key }: StorageEvent) => {
      if (key !== STORAGE_KEY && key !== null) return;
      const timers = readSaved();
      // That tab may be one in which the browser blocks sound.
      const finished = new Set(timers.flatMap(({ id, state }) => (state === "done" ? [id] : [])));
      this.ring(this.timers.filter(({ id }) => finished.has(id)));
      this.show(timers);
    };
    // A browser that blocks sound allows it from the first tap on.
    const onClick = () => {
      if (this.timers.length > 0) this.sound.allow();
    };
    addEventListener("storage", onStorage);
    addEventListener("click", onClick);
    this.waitForNextEnd();
    return () => {
      removeEventListener("storage", onStorage);
      removeEventListener("click", onClick);
      this.stopWaiting();
    };
  }

  start(timer: Pick<Timer, "recipe" | "step" | "label">, duration: number): void {
    this.sound.allow();
    const id = Math.max(0, ...this.timers.map(({ id }) => id)) + 1;
    this.change([...this.timers, { ...timer, id, state: "running", endsAt: Date.now() + duration }]);
  }

  pause(id: number): void {
    this.update(id, (timer) => {
      const left = getTimeLeft(timer);
      return left > 0 ? { state: "paused", left } : null;
    });
  }

  resume(id: number): void {
    this.update(id, (timer) =>
      timer.state === "paused" ? { state: "running", endsAt: Date.now() + timer.left } : null,
    );
  }

  remove(id: number): void {
    this.change(this.timers.filter((timer) => timer.id !== id));
  }

  /** Puts one timer in the state that `getState` returns, or leaves it as it is for null. */
  private update(id: number, getState: (timer: Timer) => TimerState | null): void {
    this.change(this.timers.map((timer) => (timer.id === id ? withState(timer, getState(timer)) : timer)));
  }

  private change(timers: Timer[]): void {
    save(timers);
    this.show(timers);
  }

  private show(timers: Timer[]): void {
    this.timers = timers;
    this.waitForNextEnd();
    for (const listener of this.listeners) listener();
  }

  private waitForNextEnd(): void {
    this.stopWaiting();
    const ends = this.timers.flatMap((timer) => (timer.state === "running" ? [timer.endsAt] : []));
    if (ends.length === 0) return;
    const delay = Math.min(...ends) - Date.now();
    // Browsers slow down an interval in a hidden tab, but not a single timeout. The timeout is late after the device
    // was asleep, and the interval then makes up for it.
    const timeout = setTimeout(() => this.finishDue(), Math.min(Math.max(0, delay), MAX_DELAY));
    const interval = setInterval(() => this.finishDue(), SECOND);
    this.stopWaiting = () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }

  private finishDue(): void {
    const isDue = (timer: Timer) => timer.state === "running" && timer.endsAt <= Date.now();
    const due = this.timers.filter(isDue);
    if (due.length === 0) return;
    this.change(this.timers.map((timer) => (isDue(timer) ? withState(timer, { state: "done" }) : timer)));
    this.ring(due);
  }

  /** Rings once for all of these timers that were still running. */
  private ring(timers: Timer[]): void {
    const ends = timers.flatMap((timer) => (timer.state === "running" ? [timer.endsAt] : []));
    if (ends.length > 0) this.sound.ring(Math.max(...ends));
  }
}

function withState(timer: Timer, state: TimerState | null): Timer {
  if (state === null) return timer;
  const { id, recipe, step, label } = timer;
  return { id, recipe, step, label, ...state };
}

function readSaved(): Timer[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isTimer) : [];
  } catch {
    // Storage is blocked, or holds something else.
    return [];
  }
}

function isTimer(value: unknown): value is Timer {
  if (typeof value !== "object" || value === null) return false;
  const { id, recipe, step, label, state, endsAt, left } = value as Record<string, unknown>;
  return (
    typeof id === "number" &&
    typeof recipe === "string" &&
    typeof step === "number" &&
    typeof label === "string" &&
    (state === "done" ||
      (state === "running" && typeof endsAt === "number") ||
      (state === "paused" && typeof left === "number"))
  );
}

function save(timers: Timer[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(timers));
  } catch {
    // Without storage the timers last until the reload.
  }
}

const TimersContext = createContext<TimerStore | null>(null);

export const TimersProvider = TimersContext.Provider;

export function useTimerStore(): TimerStore {
  const store = useContext(TimersContext);
  if (store === null) throw new Error("There is no TimersProvider.");
  return store;
}

export function useTimers(): Timer[] {
  const store = useTimerStore();
  return useSyncExternalStore(store.subscribe, store.getTimers);
}
