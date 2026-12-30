import { useQuery } from "@tanstack/react-query";
import { COINS } from "codedex-shared/contracts";
import { Link } from "react-router";

import { dailyQuery } from "../api/queries";
import { useUser } from "../api/session";
import DifficultyChip from "./DifficultyChip";
import Icon from "./Icon";
import problemName from "../utils/problemName";

/** The problem that everyone gets today. Pages work without it, so it only appears once it is there. */
function DailyCard() {
  const user = useUser();
  const { data } = useQuery(dailyQuery(user === null ? null : user?.id));
  if (!data) return null;
  const { date, endsAt, problem } = data;
  const hours = Math.ceil((Date.parse(endsAt) - Date.now()) / (60 * 60 * 1000));
  return (
    <Link className="card-box flex items-center gap-4 !py-4 hover:bg-base-200" to={`/problems/${problem.slug ?? problem._id}`}>
      <span className="ws-good">
        <Icon name="day" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="ws-muted block text-sm">
          Daily problem, {new Date(date).toLocaleDateString("en", { day: "numeric", month: "long", timeZone: "UTC" })} · {hours > 1 ? `${hours} hours left` : "less than an hour left"}
        </span>
        <span className="font-semibold">{problemName(problem)}</span>
      </span>
      {problem.progress === "solved" && (
        <span className="ws-good inline-flex items-center gap-1 text-sm">
          <Icon name="solved" />
          Solved
        </span>
      )}
      {problem.progress !== "solved" && (
        <span className="ws-warn inline-flex items-center gap-1 text-sm" title={`Solve it today for ${COINS.daily} coins`}>
          <Icon name="coin" />+{COINS.daily}
        </span>
      )}
      <DifficultyChip difficulty={problem.difficulty} />
    </Link>
  );
}

export default DailyCard;
