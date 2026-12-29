import type { Language } from "codedex-shared/contracts";

import Languages from "../constants/Languages";

export const languageName = (language: Language) => Languages.find(({ value }) => value === language)?.languageName ?? language;

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];

/** Such as "5 minutes ago", or the date if it is more than a week ago. */
export function timeAgo(date: string) {
  const seconds = (Date.now() - new Date(date).getTime()) / 1000;
  if (seconds > 7 * 86400) return new Date(date).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
  const [unit, size] = UNITS.find(([, size]) => seconds >= size) ?? [];
  return unit && size ? relative.format(-Math.floor(seconds / size), unit) : "just now";
}

export const fullTime = (date: string) => new Date(date).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });

export const formatMemory = (kb: number) => `${(kb / 1024).toLocaleString("en", { maximumFractionDigits: 1 })} MB`;

export const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;
