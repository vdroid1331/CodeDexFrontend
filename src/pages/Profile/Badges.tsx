import { listBadges, type PracticeStats } from "codedex-shared/contracts";

import Icon from "../../components/Icon";
import { languageName, plural } from "../../utils/format";

/** Streaks, and what a user has earned so far. */
function Badges({ stats }: { stats: PracticeStats }) {
  const { currentStreak, longestStreak, languages } = stats;
  const badges = listBadges(stats);
  const earned = badges.filter(({ isEarned }) => isEarned).length;
  return (
    <>
      <section className="card-box" aria-label="Streaks">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div>
            <dt className="ws-muted text-sm">Current streak</dt>
            <dd className="mt-1 flex items-center gap-2 text-xl font-bold">
              {currentStreak > 0 && (
                <span className="ws-warn">
                  <Icon name="flame" />
                </span>
              )}
              {plural(currentStreak, "day")}
            </dd>
          </div>
          <div>
            <dt className="ws-muted text-sm">Longest streak</dt>
            <dd className="mt-1 text-xl font-bold">{plural(longestStreak, "day")}</dd>
          </div>
          <div>
            <dt className="ws-muted text-sm">Languages</dt>
            <dd className="mt-1 font-semibold leading-7">{languages.length > 0 ? [...languages].sort().map(languageName).join(", ") : "None yet"}</dd>
          </div>
        </dl>
      </section>
      <section className="card-box" aria-label="Badges">
        <div className="mb-4 flex items-baseline justify-between">
          <h2>Badges</h2>
          <span className="ws-muted text-sm">
            {earned} of {badges.length}
          </span>
        </div>
        <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {badges.map(({ id, name, text, value, goal, isEarned }) => (
            <li key={id} className="badge-tile" data-earned={isEarned}>
              <Icon name="badge" />
              <span className="min-w-0 flex-1">
                <span className={isEarned ? "font-semibold" : "ws-muted font-semibold"}>{name}</span>
                <span className="ws-muted block text-sm">{text}</span>
              </span>
              <span className="ws-muted text-sm tabular-nums">{isEarned ? "Earned" : `${value} / ${goal}`}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default Badges;
