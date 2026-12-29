import { useQueryClient } from "@tanstack/react-query";
import { type AdminContest, MATCH_STATUSES, type MatchStatus, type SolutionMatchDetails } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import { contestKey, decideMatch, startRatings, useMatch, useMatches } from "../../../api/admin";
import { forgetContests } from "../../../api/contests";
import { useUser } from "../../../api/session";
import Icon from "../../../components/Icon";
import { Failure, Loading } from "../../../components/States";
import useAction from "../../../hooks/useAction";
import { fullTime, languageName, plural } from "../../../utils/format";
import { ConfirmDialog, ErrorText, FilterSelect, Table, Time } from "../parts";
import { can } from "../sections";
import type { UpdateContest } from "./ContestEditorPage";
import MatchSummary from "./MatchSummary";

const STATUS_NAMES: Record<MatchStatus, string> = { open: "Open", cleared: "Means nothing", confirmed: "Disqualified" };
const TONES: Record<MatchStatus, string> = { open: "ws-medium", cleared: "", confirmed: "ws-hard" };

/** What is left to do after the end: look at solutions that are alike, then change the ratings. */
function ResultsTab({ contest, update }: { contest: AdminContest; update: UpdateContest }) {
  const { id, phase, isCompared, openMatches, isRated, ratings } = contest;
  const [searchParams, setSearchParams] = useSearchParams();
  const matchId = searchParams.get("match");
  const [status, setStatus] = useState<string>();
  const [page, setPage] = useState(1);
  const [isAsking, setIsAsking] = useState(false);
  const query = useMatches(id, status, page);

  if (matchId && /^[0-9a-f]{24}$/.test(matchId)) return <Match contest={contest} matchId={matchId} onBack={() => setSearchParams({ tab: "results" })} />;
  if (!isCompared) {
    return (
      <p className="card-box" role="status">
        {phase === "finished" ? (
          <span className="flex items-center gap-3">
            <span className="ws-spinner" /> The solutions are being compared with each other…
          </span>
        ) : (
          "After the end, all accepted solutions are compared with each other. Pairs that look alike appear here, and you decide what they mean."
        )}
      </p>
    );
  }
  return (
    <>
      <section className="card-box mb-5 flex flex-wrap items-center gap-4" aria-label="Ratings">
        <p className="mr-auto" role="status">
          {!isRated
            ? "This contest doesn't count for ratings."
            : ratings === "done"
              ? "The ratings are updated."
              : ratings === "running"
                ? "The ratings are being updated…"
                : openMatches > 0
                  ? `Before the ratings can change, decide about ${plural(openMatches, "match", "matches")}.`
                  : "Everything is decided, so the ratings can change now."}
        </p>
        {isRated && ratings === "none" && (
          <button className="btn btn-primary btn-sm" disabled={openMatches > 0} onClick={() => setIsAsking(true)}>
            Update the ratings
          </button>
        )}
      </section>
      <div className="mb-3 flex items-center gap-3">
        <h2>Solutions that look alike</h2>
        <FilterSelect
          label="Decision"
          any="All"
          value={status}
          options={MATCH_STATUSES.map((value) => ({ value, name: STATUS_NAMES[value] }))}
          onChange={(value) => {
            setStatus(value || undefined);
            setPage(1);
          }}
        />
      </div>
      <Table
        query={query}
        page={page}
        onChangePage={setPage}
        name={["match", "matches"]}
        empty="No solutions look alike."
        columns={["Problem", "Users", "Alike", "Language", "Decision", ""]}
        row={({ id: match, label, users, similarity, language, status, decidedBy }) => (
          <tr key={match}>
            <td>{label}</td>
            <td className="admin-text">{users.map(({ username }) => username).join(" and ")}</td>
            <td>{similarity}%</td>
            <td>{languageName(language)}</td>
            <td>
              <span className={`ws-chip ${TONES[status]}`}>{STATUS_NAMES[status]}</span> {decidedBy && <span className="ws-muted text-sm">by {decidedBy}</span>}
            </td>
            <td>
              <Link className="link" to={`?tab=results&match=${match}`}>
                Compare
              </Link>
            </td>
          </tr>
        )}
      />
      {isAsking && (
        <ConfirmDialog title="Update the ratings" confirm="Update" onConfirm={() => update(() => startRatings(id))} onClose={() => setIsAsking(false)}>
          <p>Everyone in the standings gets a new rating. After that, decisions about matches can't change anymore.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

function Match({ contest, matchId, onBack }: { contest: AdminContest; matchId: string; onBack: () => void }) {
  const { data, error, refetch } = useMatch(contest.id, matchId);
  return (
    <>
      <button className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" onClick={onBack}>
        <Icon name="back" />
        All matches
      </button>
      {data ? <Comparison key={data.decidedAt} contest={contest} match={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={8} />}
    </>
  );
}

/** Both solutions next to each other, with what they have in common marked. */
function Comparison({ contest, match }: { contest: AdminContest; match: SolutionMatchDetails }) {
  const { id, label, problemId, language, similarity, users, solutions, status, reason, decidedBy, decidedAt } = match;
  const me = useUser();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const [disqualify, setDisqualify] = useState(() => (status === "confirmed" ? users.filter(({ isDisqualified }) => isDisqualified).map(({ userId }) => userId) : []));
  const [text, setText] = useState(reason ?? "");
  const decide = () =>
    run(async () => {
      await decideMatch(contest.id, id, { disqualify, reason: text });
      await Promise.all([
        ...["match", "matches"].map((name) => queryClient.invalidateQueries({ queryKey: ["admin", me?.id, name] })),
        queryClient.invalidateQueries({ queryKey: contestKey(me?.id, contest.id) }),
      ]);
      forgetContests(queryClient);
    });

  return (
    <>
      <h2 className="mb-4">
        Problem {label} in {languageName(language)}, {similarity}% alike
      </h2>
      <div className="admin-pair mb-5">
        {solutions.map(({ code, lines, submittedAt }, i) => (
          <section key={users[i].userId} aria-label={`Solution of ${users[i].username}`}>
            <p className="mb-2 flex flex-wrap items-baseline gap-x-3">
              <Link className="link font-semibold" to={`/u/${encodeURIComponent(users[i].username)}`}>
                {users[i].username}
              </Link>
              <time className="ws-muted text-sm" dateTime={submittedAt}>
                {fullTime(submittedAt)}
              </time>
              {can(me, "submission:read:any") && (
                <Link className="link text-sm" to={`/submissions/${users[i].submissionId}`}>
                  Submission
                </Link>
              )}
            </p>
            <pre className="ws-block !max-h-[600px] !whitespace-pre">
              {code.split("\n").map((line, at) => (
                <div key={at} className={lines.includes(at) ? "alike" : ""}>
                  {line || " "}
                </div>
              ))}
            </pre>
          </section>
        ))}
      </div>
      <p className="ws-muted mb-5 text-sm">
        Marked lines have the same structure in both, whatever the names are. Short or common solutions can look alike by chance, so look at{" "}
        <Link className="link" to={`/admin/problems/${problemId}`}>
          the problem
        </Link>
        , too.
      </p>
      <MatchSummary contestId={contest.id} matchId={id} />
      <section className="card-box admin-form" aria-label="Decision">
        <h2>Decision</h2>
        {decidedAt && (
          <p className="ws-muted text-sm">
            {STATUS_NAMES[status]}, by {decidedBy}, <Time date={decidedAt} />
          </p>
        )}
        {contest.ratings !== "none" ? (
          <p className="text-sm">The ratings were already changed, so this is final.</p>
        ) : (
          <>
            {users.map(({ userId, username }) => (
              <label key={userId} className="ws-check">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  checked={disqualify.includes(userId)}
                  onChange={(e) => setDisqualify(e.target.checked ? [...disqualify, userId] : disqualify.filter((other) => other !== userId))}
                />
                Disqualify {username}
              </label>
            ))}
            {disqualify.length > 0 && (
              <label className="flex flex-col gap-1">
                <span className="text-sm">Reason, which they will see</span>
                <textarea className="textarea textarea-bordered" rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
              </label>
            )}
            <ErrorText>{error}</ErrorText>
            <button className={`btn btn-sm self-start ${disqualify.length > 0 ? "btn-error" : "btn-primary"}`} disabled={isBusy || (disqualify.length > 0 && !text.trim())} onClick={decide}>
              {disqualify.length > 0 ? `Disqualify ${disqualify.length === 1 ? "one user" : "both"}` : "It means nothing"}
            </button>
          </>
        )}
      </section>
    </>
  );
}

export default ResultsTab;
