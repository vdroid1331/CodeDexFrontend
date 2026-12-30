import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type AdminSubmission, isJudged, type Language, LANGUAGES, SUBMISSION_STATUSES, type Verdict, VERDICTS } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { fetchProblem } from "../../api";
import { rejudgeMany, rejudgeOne, searchUsers, useAdminSubmissions, useNames, useRejudgeCount } from "../../api/admin";
import { titlesQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Languages from "../../constants/Languages";
import { toneOf, VERDICT_NAMES } from "../../constants/Verdicts";
import useAction from "../../hooks/useAction";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { languageName } from "../../utils/format";
import { ConfirmDialog, DateFilters, ErrorText, FilterChip, FilterSelect, FilterText, Table, Time } from "./parts";
import { can } from "./sections";
import problemName from "../../utils/problemName";

const LANGUAGE_OPTIONS = Languages.map(({ value, languageName }) => ({ value, name: languageName }));
const toOptions = <T extends keyof typeof VERDICT_NAMES>(values: readonly T[]) => values.map((value) => ({ value, name: value === "IE" ? "Judge error" : VERDICT_NAMES[value] }));

type RejudgeProps = { problemId: string; title: string; status?: Verdict; language?: Language; onClose: () => void };

/** Many at once. Says how many before anything happens. */
function RejudgeDialog({ problemId, title, onClose, ...initial }: RejudgeProps) {
  const navigate = useNavigate();
  const [status, setStatus] = useState(initial.status);
  const [language, setLanguage] = useState(initial.language);
  const { data, error, isFetching } = useRejudgeCount({ problemId, status, language }, true);
  const count = isFetching ? undefined : data?.count;
  return (
    <ConfirmDialog
      title={`Judge submissions for ${title} again`}
      confirm={count ? `Judge ${count.toLocaleString("en")} again` : "Judge again"}
      disabled={!count}
      onClose={onClose}
      onConfirm={async () => {
        await rejudgeMany({ problemId, status, language, expected: count! });
        navigate("/admin/rejudges");
      }}
    >
      <div className="flex flex-wrap gap-2">
        <FilterSelect label="Verdict to judge again" any="Any verdict" value={status} options={toOptions(VERDICTS)} onChange={(value) => setStatus((value || undefined) as Verdict)} />
        <FilterSelect label="Language to judge again" any="Any language" value={language} options={LANGUAGE_OPTIONS} onChange={(value) => setLanguage((value || undefined) as Language)} />
      </div>
      <p role="status">
        {error ? "The number of submissions can't be loaded." : count === undefined ? "Counting…" : `${count.toLocaleString("en")} ${count === 1 ? "submission matches" : "submissions match"}.`}
      </p>
      <p className="ws-muted text-sm">They keep their verdict until there is a new one, and go after everything that users submit in the meantime.</p>
    </ConfirmDialog>
  );
}

function Row({ submission, userName, title, canRejudge }: { submission: AdminSubmission; userName: string; title: string; canRejudge: boolean }) {
  const { submissionId, userId, problemId, language, status, createdAt, isRejudging } = submission;
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const { set } = useFilters();
  const judgeAgain = async () => {
    await rejudgeOne(submissionId);
    await new Promise((done) => setTimeout(done, 700)); // it starts in the background
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
  };
  return (
    <tr>
      <td>
        <Link className={`font-medium hover:underline ${toneOf(status)}`} to={`/submissions/${submissionId}`}>
          {status === "IE" ? "Judge error" : VERDICT_NAMES[status]}
        </Link>
      </td>
      <td className="admin-text">
        <button className="text-left hover:underline" title="Only this problem" onClick={() => set({ problem: problemId })}>
          {title}
        </button>
      </td>
      <td>
        <button className="hover:underline" title="Only this user" onClick={() => set({ user: userId })}>
          {userName}
        </button>
      </td>
      <td>{languageName(language)}</td>
      <td>
        <Time date={createdAt} />
      </td>
      <td className="text-right">
        {isRejudging ? (
          <span className="ws-muted">Judging again…</span>
        ) : (
          canRejudge &&
          isJudged(status) && (
            <button className="btn btn-xs" disabled={isBusy} onClick={() => run(judgeAgain)}>
              Judge again
            </button>
          )
        )}
        <ErrorText>{error}</ErrorText>
      </td>
    </tr>
  );
}

/** Of all users. */
function SubmissionsPage() {
  useTitle("Submissions");
  const user = useUser();
  const { page, get, oneOf, set } = useFilters();
  const { run, error } = useAction();
  const [isRejudging, setIsRejudging] = useState(false);
  const status = oneOf("status", SUBMISSION_STATUSES);
  const language = oneOf("language", LANGUAGES);
  const isId = (text: string) => (/^[0-9a-f]{24}$/.test(text) ? text : undefined);
  const problemId = isId(get("problem"));
  const userId = isId(get("user"));
  const isDate = (text: string) => (text && !Number.isNaN(Date.parse(text)) ? new Date(text).toISOString() : undefined);
  const from = isDate(get("from"));
  const to = isDate(get("to"));

  const query = useAdminSubmissions({ page, status, language, problemId, userId, from, to });
  const items = query.data?.items ?? [];
  const nameOf = useNames([...items.map(({ userId }) => userId), ...(userId ? [userId] : [])]);
  const { data: problems } = useQuery(titlesQuery([...items.map(({ problemId }) => problemId), ...(problemId ? [problemId] : [])]));
  const titleOf = (id: string) => (problems?.[id] ? problemName(problems[id]) : `problem ${id.slice(-6)}`);
  const canRejudge = can(user, "submission:rejudge");

  const findUser = (name: string) =>
    run(async () => {
      const found = name ? (await searchUsers(name)).find(({ username, email }) => [username.toLowerCase(), email].includes(name.toLowerCase())) : undefined;
      if (name && !found) throw new Error(`There is no user ${name}`);
      set({ user: found?.id ?? "" });
    });
  const findProblem = (text: string) =>
    run(async () => set({ problem: text ? (await fetchProblem(text.split("/").at(-1)!.trim().toLowerCase().replace(/\s+/g, "-")))._id : "" }));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1>Submissions</h1>
        {canRejudge && (
          <div className="flex gap-2">
            <Link className="btn btn-sm" to="/admin/rejudges">
              Judged again
            </Link>
            <button className="btn btn-primary btn-sm" disabled={!problemId} title={problemId ? undefined : "Choose a problem first"} onClick={() => setIsRejudging(true)}>
              Judge many again
            </button>
          </div>
        )}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="search">
        {userId ? <FilterChip onClear={() => set({ user: "" })}>By {nameOf(userId)}</FilterChip> : <FilterText label="Username or email" value="" onSearch={findUser} />}
        {problemId ? <FilterChip onClear={() => set({ problem: "" })}>{titleOf(problemId)}</FilterChip> : <FilterText label="Address of a problem" value="" onSearch={findProblem} />}
        <FilterSelect label="Verdict" any="Any verdict" value={status} options={toOptions(SUBMISSION_STATUSES)} onChange={(status) => set({ status })} />
        <FilterSelect label="Language" any="Any language" value={language} options={LANGUAGE_OPTIONS} onChange={(language) => set({ language })} />
        <DateFilters from={get("from")} to={get("to")} onChange={set} />
      </div>
      <ErrorText>{error}</ErrorText>
      <Table
        query={query}
        page={page}
        name={["submission", "submissions"]}
        empty="No submission matches these filters."
        columns={["Verdict", "Problem", "User", "Language", "Submitted", ""]}
        row={(submission) => (
          <Row key={submission.submissionId} submission={submission} userName={nameOf(submission.userId)} title={titleOf(submission.problemId)} canRejudge={canRejudge} />
        )}
      />
      {isRejudging && problemId && (
        <RejudgeDialog problemId={problemId} title={titleOf(problemId)} status={VERDICTS.find((verdict) => verdict === status)} language={language} onClose={() => setIsRejudging(false)} />
      )}
    </>
  );
}

export default SubmissionsPage;
