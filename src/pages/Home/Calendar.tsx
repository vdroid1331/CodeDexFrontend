import type { UserActivity } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import Icon from "../../components/Icon";
import { plural } from "../../utils/format";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
/** The server knows one year. */
const MONTHS_BACK = 11;

/** Days with a submission in one month, and the streak. */
function Calendar({ activity: { days, today = new Date().toISOString().slice(0, 10), stats, missedDays = [] } }: { activity: UserActivity }) {
  const [back, setBack] = useState(0);
  const counts = new Map(days.map(({ date, count }) => [date, count]));
  const [year, month] = today.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 - back, 1));
  const length = new Date(Date.UTC(year, month - back, 0)).getUTCDate();
  const dateOf = (day: number) => `${first.toISOString().slice(0, 8)}${String(day).padStart(2, "0")}`;

  return (
    <section className="card-box" aria-label="Calendar">
      <div className="mb-3 flex items-center">
        <h2 className="mr-auto">{first.toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
        <button className="ws-icon-button" aria-label="Month before" disabled={back === MONTHS_BACK} onClick={() => setBack(back + 1)}>
          <Icon name="back" />
        </button>
        <button className="ws-icon-button" aria-label="Month after" disabled={back === 0} onClick={() => setBack(back - 1)}>
          <Icon name="next" />
        </button>
      </div>
      <div className="calendar">
        {WEEKDAYS.map((name) => (
          <span key={name} className="ws-muted" aria-hidden="true">
            {name}
          </span>
        ))}
        {Array.from({ length }, (_, i) => {
          const date = dateOf(i + 1);
          const count = counts.get(date) ?? 0;
          return (
            <time
              key={date}
              dateTime={date}
              data-active={count > 0}
              data-today={date === today}
              data-later={date > today}
              title={count > 0 ? plural(count, "submission") : undefined}
              style={i === 0 ? { gridColumnStart: first.getUTCDay() + 1 } : undefined}
            >
              {i + 1}
              {count > 0 && <span className="sr-only">, {plural(count, "submission")}</span>}
            </time>
          );
        })}
      </div>
      {stats && (
        <p className="mt-4 flex items-center gap-2 text-sm">
          <span className={stats.currentStreak > 0 ? "ws-warn" : "ws-muted"}>
            <Icon name="flame" />
          </span>
          <span>
            <b>{plural(stats.currentStreak, "day")}</b> in a row
          </span>
          <span className="ws-muted ml-auto">Longest: {stats.longestStreak}</span>
        </p>
      )}
      {missedDays.length > 0 && (
        <Link className="ws-muted mt-2 block text-sm underline" to="/coins">
          Missed a day? Fill it in with coins
        </Link>
      )}
    </section>
  );
}

export default Calendar;
