import { useQuery } from "@tanstack/react-query";
import type { Standings, StandingsResult, StandingsRow } from "codedex-shared/contracts";
import { Link } from "react-router";

import { type Contest, isVirtualRunning, standingsQuery } from "../../api/contests";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useFilters from "../../hooks/useFilters";
import { formatDuration, plural, signed, toneOfChange } from "../../utils/format";

/** Who is where, with what everyone did for each problem. */
function StandingsTable({ contest, isVirtual }: { contest: Contest; isVirtual: boolean }) {
  const user = useUser();
  const { page } = useFilters();
  const { phase } = contest;
  const isLive = isVirtual ? isVirtualRunning(contest) : phase === "running" || phase === "finishing";
  const { data, error, isPlaceholderData, refetch } = useQuery(standingsQuery(user === null ? null : user?.id, contest.id, page, isVirtual, isLive));

  if (!data) return error ? <Failure error={error} onRetry={refetch} /> : <Loading />;
  const { rows, me, isFrozen, problems, pagination } = data;
  const isOnPage = rows.some(({ userId }) => userId === me?.userId);
  return (
    <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
      {isFrozen && (
        <p className="ws-notice mb-3 rounded-lg" role="status">
          The standings are frozen until the end. New tries only show up as “?”.
        </p>
      )}
      {isVirtual && <p className="ws-muted mb-3 text-sm">Everyone as they were after the same time in the real contest, and you.</p>}
      {rows.length === 0 ? (
        <Empty text={pagination.total > 0 ? "There is nothing on this page." : "Nobody has submitted anything yet."} />
      ) : (
        <div className="table-box">
          <table className="table table-sm standings">
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">User</th>
                <th scope="col">Points</th>
                <th scope="col" title="When the last problem was solved, and what wrong tries add">
                  Penalty
                </th>
                {problems.map(({ problemId, label, points }) => (
                  <th key={problemId} scope="col" className="!text-center">
                    {label}
                    <span className="block font-normal">{points}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {me && !isOnPage && <Row row={me} problems={problems} isMe />}
              {rows.map((row) => (
                <Row key={`${row.userId}${row.isVirtual}`} row={row} problems={problems} isMe={isVirtual ? Boolean(row.isVirtual) : row.userId === me?.userId} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} totalPages={pagination.totalPages} />
    </div>
  );
}

function Row({ row: { rank, username, points, penalty, results, rating, isVirtual }, problems, isMe }: { row: StandingsRow; problems: Standings["problems"]; isMe: boolean }) {
  const change = rating && rating.after - rating.before;
  return (
    <tr className={isMe ? "standings-me" : ""}>
      <td className="tabular-nums">{rank}</td>
      <td>
        <Link className="font-medium hover:underline" to={`/u/${encodeURIComponent(username)}`}>
          {username}
        </Link>{" "}
        {isVirtual && <span className="ws-chip ml-1">Virtual</span>}
        {change !== undefined && (
          <span className={`ml-1 text-sm ${toneOfChange(change)}`} title={`Rating ${rating!.before} → ${rating!.after}`}>
            {signed(change)}
          </span>
        )}
      </td>
      <td className="font-semibold tabular-nums">{points}</td>
      <td className="ws-muted tabular-nums">{formatDuration(penalty)}</td>
      {problems.map(({ problemId }) => (
        <td key={problemId} className="!text-center">
          <Result result={results[problemId]} />
        </td>
      ))}
    </tr>
  );
}

function Result({ result }: { result?: StandingsResult }) {
  if (!result) return null;
  const { solvedAt, wrong, hidden } = result;
  if (solvedAt !== undefined) {
    return (
      <span className="ws-good tabular-nums" title={`Solved after ${formatDuration(solvedAt)}${wrong > 0 ? `, with ${plural(wrong, "wrong try", "wrong tries")}` : ""}`}>
        <span className="block font-semibold">+{wrong > 0 && wrong}</span>
        <span className="block text-xs">{formatDuration(solvedAt)}</span>
      </span>
    );
  }
  return (
    <span className="font-semibold">
      {wrong > 0 && (
        <span className="ws-bad" title={plural(wrong, "wrong try", "wrong tries")}>
          −{wrong}
        </span>
      )}
      {hidden && (
        <span className="ws-warn ml-1" title={`${plural(hidden, "try", "tries")} since the standings are frozen`}>
          ?{hidden > 1 && hidden}
        </span>
      )}
    </span>
  );
}

export default StandingsTable;
