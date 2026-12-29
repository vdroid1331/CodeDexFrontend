import { useLayoutEffect, useRef, useState } from "react";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKS = 53;

type Day = { date: string; count: number };

const levelOf = (count: number) => (count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : count < 10 ? 3 : 4);
const plural = (count: number) => `${count || "No"} ${count === 1 ? "submission" : "submissions"}`;
const format = (date: string, options: Intl.DateTimeFormatOptions) => new Date(date).toLocaleDateString("en", { timeZone: "UTC", ...options });

/** Every day of the last year, up to the one it is where the user was last. The first one is a Sunday, so that rows are weekdays. */
function listDays(days: Day[], lastDay?: string) {
  const counts = new Map(days.map(({ date, count }) => [date, count]));
  const today = Math.floor((lastDay ? Date.parse(lastDay) : Date.now()) / DAY_MS);
  const weekday = (today + 4) % 7; // day 0 was a Thursday
  const first = today - weekday - (WEEKS - 1) * 7;
  return Array.from({ length: today - first + 1 }, (_, i): Day => {
    const date = new Date((first + i) * DAY_MS).toISOString().slice(0, 10);
    return { date, count: counts.get(date) ?? 0 };
  });
}

/** How many submissions there were on each day of the last year. */
function Heatmap({ days, today }: { days: Day[]; today?: string }) {
  const all = listDays(days, today);
  const [shown, setShown] = useState<Day | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const total = all.reduce((sum, { count }) => sum + count, 0);
  const activeDays = all.filter(({ count }) => count > 0).length;

  // On phones only a part fits: start with the latest
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);

  // Named above the first week that starts in a new month
  const weeks = all.filter((_, i) => i % 7 === 0);
  const months = weeks.map(({ date }, i) => (i > 0 && date.slice(0, 7) !== weeks[i - 1].date.slice(0, 7) ? format(date, { month: "short" }) : ""));

  return (
    <>
      <p className="mb-3" role="status">
        {shown ? (
          <>
            <b>{plural(shown.count)}</b> on {format(shown.date, { day: "numeric", month: "long", year: "numeric" })}
          </>
        ) : (
          <>
            <b>{plural(total)}</b> on {activeDays} {activeDays === 1 ? "day" : "days"} in the last year
          </>
        )}
      </p>
      <div ref={scroller} className="overflow-x-auto pb-2">
        <div className="ws-muted mb-1 flex h-4 text-xs" aria-hidden="true">
          {months.map((month, i) => (
            <span key={i} className="w-[14px] flex-none whitespace-nowrap">
              {month}
            </span>
          ))}
        </div>
        <div className="heatmap" aria-hidden="true" onPointerLeave={() => setShown(null)}>
          {all.map((day) => (
            <i key={day.date} data-level={levelOf(day.count)} onPointerEnter={() => setShown(day)} />
          ))}
        </div>
      </div>
      <div className="ws-muted mt-1 flex items-center justify-end gap-1.5 text-xs" aria-hidden="true">
        Less
        <div className="heatmap" style={{ gridTemplateRows: "11px" }}>
          {[0, 1, 2, 3, 4].map((level) => (
            <i key={level} data-level={level} />
          ))}
        </div>
        More
      </div>
      <ul className="sr-only">
        {all
          .filter(({ count }) => count > 0)
          .map(({ date, count }) => (
            <li key={date}>
              {date}: {plural(count)}
            </li>
          ))}
      </ul>
    </>
  );
}

export default Heatmap;
