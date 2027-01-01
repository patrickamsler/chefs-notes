import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter, type NavigateFunction, useNavigate } from "react-router";
import type { FolderResponse, Recipe, RecipeCard, Step } from "server";
import { afterEach, beforeEach, vi } from "vitest";
import { App } from "../src/app.tsx";

interface FakeResponse {
  status: number;
  body: unknown;
}

/** What the fake server answers, by address. Any other address is not found. */
export const answers = new Map<string, FakeResponse>();

/** What the browser reports for media queries. */
export const browser = { desktop: true, dark: false };

export function answer(address: string, body: unknown, status = 200): void {
  answers.set(address, { status, body });
}

beforeEach(() => {
  answers.clear();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  Object.assign(browser, { desktop: true, dark: false });
  vi.stubGlobal("fetch", async (address: string) => {
    const { status, body } = answers.get(address) ?? { status: 404, body: { error: "not-found" } };
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  });
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return query.includes("dark") ? browser.dark : browser.desktop;
    },
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

let navigate: NavigateFunction;

function BrowserButtons() {
  navigate = useNavigate();
  return null;
}

/** Opens the last address. Those before it are already in the browser's history. */
export function openPage(...addresses: string[]) {
  return render(
    <MemoryRouter initialEntries={addresses}>
      <BrowserButtons />
      <App />
    </MemoryRouter>,
  );
}

/** Presses the browser's back button. */
export function goBack(): void {
  act(() => void navigate(-1));
}

export function folder(changes: Partial<FolderResponse> = {}): FolderResponse {
  return { path: "", directory: "/srv/recipes", folders: [], recipes: [], recipeCount: 0, ...changes };
}

export function card(changes: Partial<RecipeCard> = {}): RecipeCard {
  return {
    path: "Soup.cook",
    faulty: false,
    title: "Soup",
    description: null,
    tags: [],
    servings: null,
    photo: null,
    ...changes,
  };
}

export function recipe(changes: Partial<Recipe> = {}): Recipe {
  return {
    path: "Soup.cook",
    faulty: false,
    title: "Soup",
    description: null,
    tags: [],
    servings: null,
    time: { total: null, prep: null, cook: null },
    source: null,
    photo: null,
    ingredients: [],
    cookware: [],
    sections: [],
    ...changes,
  };
}

export function step(items: Step["items"], changes: Partial<Step> = {}): Step {
  return { type: "step", number: 1, items, photo: null, ...changes };
}
