import type { Amount, Duration, Quantity } from "server";

/** "1 recipe", "2 recipes" */
export function formatCount(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** "4 servings", or "×2" for a recipe that gives no servings */
export function formatServings(value: number, isMultiplier: boolean): string {
  return isMultiplier ? `×${value}` : formatCount(value, "serving");
}

/** "35 min", "1 h 10 min", or the text as written */
export function formatDuration(duration: Duration): string {
  if (typeof duration === "string") return duration;
  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;
  return [hours > 0 && `${hours} h`, (minutes > 0 || hours === 0) && `${minutes} min`].filter(Boolean).join(" ");
}

/** "6:42" or "1:30:00". A started second counts as a whole one, so that 0:00 is the end. */
export function formatClock(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1000);
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const start = hours > 0 ? `${hours}:${twoDigits(minutes)}` : minutes;
  return `${start}:${twoDigits(seconds % 60)}`;
}

export function formatAmount({ quantity, unit }: Amount): string {
  return unit === null ? formatQuantity(quantity) : `${formatQuantity(quantity)} ${unit}`;
}

const FRACTION_SIGNS: Record<string, string> = { "1/4": "¼", "1/3": "⅓", "1/2": "½", "2/3": "⅔", "3/4": "¾" };

/** The quantity as written, set with fraction signs and an en dash. */
function formatQuantity(quantity: Quantity): string {
  if (quantity.type === "text") return quantity.text;
  return quantity.text
    .replace(/(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)/gu, (written, whole = "", numerator, denominator) => {
      const sign = FRACTION_SIGNS[`${numerator}/${denominator}`];
      return sign ? `${whole}${sign}` : written;
    })
    .replace(/\s*[-–—]\s*/u, "–");
}
