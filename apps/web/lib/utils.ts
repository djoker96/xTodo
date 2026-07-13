import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Today's date as a local YYYY-MM-DD string. Matches how DatePicker emits dates,
// so "today" quick-buttons stay consistent with picked dates across timezones
// (new Date().toISOString() would use UTC and shift the day before ~07:00 in UTC+7).
export function todayLocalYMD(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
