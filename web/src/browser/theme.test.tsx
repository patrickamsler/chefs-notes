import { cleanup, fireEvent, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { answer, browser, folder, openPage } from "../test-helpers.tsx";

const chosenTheme = () => document.documentElement.dataset.theme;

beforeEach(() => answer("/api/folders", folder()));

test("the colours follow the system until the user chooses", () => {
  openPage("/");
  expect(screen.getByRole("button", { name: "Use dark colours" })).toBeTruthy();
  expect(chosenTheme()).toBeUndefined();
  cleanup();

  browser.dark = true;
  openPage("/");
  expect(screen.getByRole("button", { name: "Use light colours" })).toBeTruthy();
  expect(chosenTheme()).toBeUndefined();
});

test("the choice wins over the system and survives a reload", () => {
  openPage("/");
  fireEvent.click(screen.getByRole("button", { name: "Use dark colours" }));
  expect(chosenTheme()).toBe("dark");

  cleanup();
  delete document.documentElement.dataset.theme;
  openPage("/");
  expect(chosenTheme()).toBe("dark");
  fireEvent.click(screen.getByRole("button", { name: "Use light colours" }));
  expect(chosenTheme()).toBe("light");
});

test("without storage the choice lasts until the reload", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  });
  openPage("/");
  fireEvent.click(screen.getByRole("button", { name: "Use dark colours" }));
  fireEvent.click(screen.getByRole("link", { name: "Chef’s Notes, all recipes" }));
  expect(chosenTheme()).toBe("dark");
  expect(screen.getByRole("button", { name: "Use light colours" })).toBeTruthy();
});
