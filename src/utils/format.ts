import { type Language, LANGUAGE_INFO } from "codedex-shared/contracts";

export const languageName = (language: Language) => LANGUAGE_INFO[language].name;

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];

/** Such as "5 minutes ago", or the date if it is more than a week ago. */
export function timeAgo(date: string) {
  const seconds = (Date.now() - new Date(date).getTime()) / 1000;
  if (seconds > 7 * 86400) return new Date(date).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
  const [unit, size] = UNITS.find(([, size]) => seconds >= size) ?? [];
  return unit && size ? relative.format(-Math.floor(seconds / size), unit) : "just now";
}

/** Of a day such as 2026-12-20, which is the same everywhere. */
export const fullDate = (day: string) => new Date(day).toLocaleDateString("en", { dateStyle: "medium", timeZone: "UTC" });
export const fullTime = (date: string) => new Date(date).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });

export const formatMemory = (kb: number) => `${(kb / 1024).toLocaleString("en", { maximumFractionDigits: 1 })} MB`;

/** From the smallest unit, such as paise. */
export const formatPrice = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency, minimumFractionDigits: amount % 100 ? 2 : 0 }).format(amount / 100);

export const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

/** Such as "1:05:09", or "2 days 3 h" if it is long. */
export function formatDuration(seconds: number) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  if (days > 0) return `${plural(days, "day")} ${hours} h`;
  const [minutes, rest] = [Math.floor((seconds % 3600) / 60), String(seconds % 60).padStart(2, "0")];
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

/** Such as "1 h 30 min". */
export function formatMinutes(minutes: number) {
  const parts = [
    [Math.floor(minutes / 1440), "d"],
    [Math.floor((minutes % 1440) / 60), "h"],
    [minutes % 60, "min"],
  ] as const;
  return parts.filter(([count]) => count > 0).map(([count, unit]) => `${count} ${unit}`).join(" ") || "0 min";
}

export const toneOfChange = (change: number) => (change > 0 ? "ws-good" : change < 0 ? "ws-bad" : "ws-muted");
export const signed = (change: number) => (change > 0 ? `+${change}` : change < 0 ? `−${-change}` : "±0");

/** Of a year, in whole units, such as "₹24L" or "$180K". */
export const formatPay = (amount: number, currency: string) =>
  new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(amount);
