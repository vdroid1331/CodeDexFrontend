export type ChartData = {
  type: "bar" | "line" | "pie";
  title: string;
  /** Behind every value, such as "%" */
  unit: string;
  labels: string[];
  series: { name: string; values: number[] }[];
};

/** Every series has a color of its own, and so does every slice. More would be hard to tell apart. */
const MAX_COLORS = 6;

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";
const isAmount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** What a ```chart block of a statement says, or null if it can't be drawn. */
function parseChart(text: string): ChartData | null {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const { type, title, unit = "", labels, series } = data ?? {};
  const fits =
    ["bar", "line", "pie"].includes(type) &&
    isText(title) &&
    typeof unit === "string" &&
    Array.isArray(labels) &&
    labels.length > 0 &&
    labels.every(isText) &&
    Array.isArray(series) &&
    series.length > 0 &&
    series.length <= (type === "pie" ? 1 : MAX_COLORS) &&
    (type !== "pie" || labels.length <= MAX_COLORS) &&
    series.every((one) => isText(one?.name) && Array.isArray(one.values) && one.values.length === labels.length && one.values.every(isAmount));
  return fits ? { type, title, unit, labels, series } : null;
}

export default parseChart;
