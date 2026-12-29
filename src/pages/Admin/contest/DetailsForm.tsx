import type { AdminContest, AdminProblemSummary, Difficulty, SaveContest } from "codedex-shared/contracts";
import { MAX_CONTEST_PROBLEMS } from "codedex-shared/contracts";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link } from "react-router";

import { saveContest, searchForContest } from "../../../api/admin";
import DifficultyChip from "../../../components/DifficultyChip";
import Icon from "../../../components/Icon";
import useAction from "../../../hooks/useAction";
import { ErrorText } from "../parts";
import type { UpdateContest } from "./ContestEditorPage";

type Item = Pick<AdminContest["problems"][number], "problemId" | "title" | "difficulty" | "points" | "isReserved">;

const POINTS: Record<Difficulty, number> = { easy: 100, medium: 200, hard: 300 };

/** What <input type="datetime-local"> wants: the time where the user is. */
function toLocal(date: string) {
  const time = new Date(date);
  return new Date(time.getTime() - time.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function DetailsForm({ contest, update }: { contest: AdminContest; update: UpdateContest }) {
  const { id, version, isPublished, phase } = contest;
  const [fields, setFields] = useState(() => ({
    title: contest.title,
    description: contest.description,
    startsAt: toLocal(contest.startsAt),
    durationMinutes: contest.durationMinutes,
    freezeMinutes: contest.freezeMinutes,
    penaltyMinutes: contest.penaltyMinutes,
    isRated: contest.isRated,
  }));
  const [problems, setProblems] = useState<Item[]>(contest.problems);
  const [isChanged, setIsChanged] = useState(false);
  const { run, isBusy, error } = useAction();
  const hasStarted = isPublished && phase !== "upcoming";

  const set = (changes: Partial<typeof fields>) => {
    setFields({ ...fields, ...changes });
    setIsChanged(true);
  };
  const change = (next: Item[]) => {
    setProblems(next);
    setIsChanged(true);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const body: SaveContest = {
      ...fields,
      baseVersion: version,
      // The field has no seconds, so an unchanged start would move a little
      startsAt: fields.startsAt === toLocal(contest.startsAt) ? contest.startsAt : new Date(fields.startsAt).toISOString(),
      problems: problems.map(({ problemId, points }) => ({ problemId, points })),
    };
    run(() => update(() => saveContest(id, body)));
  };

  const number = (name: "durationMinutes" | "freezeMinutes" | "penaltyMinutes", label: string, hint: string, min: number, max: number, disabled = hasStarted) => (
    <Field label={label} hint={hint}>
      <input type="number" className="input input-bordered input-sm" required min={min} max={max} disabled={disabled} value={Number.isNaN(fields[name]) ? "" : fields[name]} onChange={(e) => set({ [name]: e.target.valueAsNumber })} />
    </Field>
  );
  return (
    <form className="admin-form" onSubmit={save}>
      {hasStarted && <p className="card-box">This contest has started, so only its title, its description and a later end can be changed.</p>}
      <div className="admin-pair">
        <Field label="Title">
          <input className="input input-bordered input-sm" required maxLength={100} value={fields.title} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label="Start" hint={`In your time zone, ${Intl.DateTimeFormat().resolvedOptions().timeZone}`}>
          <input type="datetime-local" className="input input-bordered input-sm" required disabled={hasStarted} value={fields.startsAt} onChange={(e) => set({ startsAt: e.target.value })} />
        </Field>
        {number("durationMinutes", "Length in minutes", "The same time for everyone", hasStarted ? contest.durationMinutes : 1, 20160, hasStarted && phase !== "running")}
        {number("freezeMinutes", "Freeze in minutes", "For this long before the end, standings show no new results. 0 for never", 0, Math.max((fields.durationMinutes || 1) - 1, 0))}
        {number("penaltyMinutes", "Penalty in minutes", "For each wrong try, once the problem is solved", 0, 60)}
        <label className="ws-check self-center">
          <input type="checkbox" className="checkbox checkbox-sm" disabled={hasStarted} checked={fields.isRated} onChange={(e) => set({ isRated: e.target.checked })} />
          Counts for ratings
        </label>
      </div>
      <Field label="Description" hint="Markdown. Everyone can read it, also before the start">
        <textarea className="textarea textarea-bordered" rows={5} maxLength={10000} value={fields.description} onChange={(e) => set({ description: e.target.value })} />
      </Field>
      <Problems items={problems} isLocked={hasStarted} onChange={change} />
      <ErrorText>{error}</ErrorText>
      <div className="flex items-center gap-3">
        <button className="btn btn-primary btn-sm" disabled={!isChanged || isBusy}>
          Save
        </button>
        {isChanged && <span className="ws-warn text-sm">Not saved yet</span>}
      </div>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="ws-muted text-xs">{hint}</span>}
    </label>
  );
}

function Problems({ items, isLocked, onChange }: { items: Item[]; isLocked: boolean; onChange: (items: Item[]) => void }) {
  const move = (index: number, to: number) => {
    const next = [...items];
    next.splice(to, 0, ...next.splice(index, 1));
    onChange(next);
  };
  return (
    <section aria-label="Problems of the contest">
      <h2 className="mb-2">Problems</h2>
      {items.length > 0 && (
        <ul className="row-list mb-3">
          {items.map(({ problemId, title, difficulty, points, isReserved }, i) => (
            <li key={problemId} className="flex flex-wrap items-center gap-3 px-4 py-2">
              <b className="w-5">{String.fromCharCode(65 + i)}</b>
              <Link className="min-w-32 flex-1 hover:underline" to={`/admin/problems/${problemId}`}>
                {title}
              </Link>
              {!isReserved && (
                <span className="ws-chip ws-medium" title="Everyone could already see and solve it">
                  Already public
                </span>
              )}
              <DifficultyChip difficulty={difficulty} />
              <label className="flex items-center gap-2 text-sm">
                Points
                <input
                  type="number"
                  className="input input-bordered input-sm w-24"
                  aria-label={`Points for ${title}`}
                  required
                  min={1}
                  max={10000}
                  disabled={isLocked}
                  value={Number.isNaN(points) ? "" : points}
                  onChange={(e) => onChange(items.map((item, at) => (at === i ? { ...item, points: e.target.valueAsNumber } : item)))}
                />
              </label>
              {!isLocked && (
                <span className="flex">
                  <button type="button" className="ws-icon-button" aria-label={`Move ${title} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                    <Icon name="up" />
                  </button>
                  <button type="button" className="ws-icon-button" aria-label={`Move ${title} down`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
                    <Icon name="down" />
                  </button>
                  <button type="button" className="ws-icon-button" aria-label={`Remove ${title}`} onClick={() => onChange(items.filter((_, at) => at !== i))}>
                    <Icon name="remove" />
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {!isLocked && items.length < MAX_CONTEST_PROBLEMS && (
        <AddProblem
          known={items.map(({ problemId }) => problemId)}
          onAdd={({ id, title, difficulty, status }) => onChange([...items, { problemId: id, title, difficulty: difficulty as Difficulty, points: POINTS[difficulty as Difficulty], isReserved: status === "reserved" }])}
        />
      )}
    </section>
  );
}

function AddProblem({ known, onAdd }: { known: string[]; onAdd: (problem: AdminProblemSummary) => void }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<AdminProblemSummary[] | null>(null);
  const { run, isBusy, error } = useAction();
  const search = () => run(async () => setFound(await searchForContest(text.trim())));
  const shown = found?.filter(({ id }) => !known.includes(id));
  return (
    <div className="card-box">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="text-sm">Add a problem that is reserved for a contest, or a public one</span>
          <input
            type="search"
            className="input input-bordered input-sm"
            placeholder="Part of its title"
            maxLength={100}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault(); // or the contest would be saved
              search();
            }}
          />
        </label>
        <button type="button" className="btn btn-sm" disabled={isBusy} onClick={search}>
          Search
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
      {shown && (
        <ul className="mt-3 flex flex-col gap-2" aria-label="Found problems">
          {shown.length === 0 && <li className="ws-muted text-sm">Nothing found. A problem has to be reserved or published first, on its own page.</li>}
          {shown.map((problem) => (
            <li key={problem.id} className="flex flex-wrap items-center gap-3">
              <span className="min-w-32 flex-1">{problem.title}</span>
              {problem.status === "published" && <span className="ws-chip ws-medium">Already public</span>}
              <DifficultyChip difficulty={problem.difficulty} />
              <button type="button" className="btn btn-xs" aria-label={`Add ${problem.title}`} onClick={() => onAdd(problem)}>
                Add
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default DetailsForm;
