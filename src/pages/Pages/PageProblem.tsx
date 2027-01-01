import "../../utils/monaco";

import Editor, { type OnMount } from "@monaco-editor/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type Attempt, MAX_PAGE_LENGTH, type PageFiles, type ShownQuestion } from "codedex-shared/contracts";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import type { Problem } from "../../api";
import { forgetInterviews, type Interview } from "../../api/interviews";
import { forgetSubmissions } from "../../api/queries";
import { attemptQuery, attemptsQuery, revealAnswer, sendAnswer } from "../../api/questions";
import { useUser } from "../../api/session";
import AccountMenu from "../../components/AccountMenu";
import Companies from "../../components/Companies";
import DifficultyChip from "../../components/DifficultyChip";
import Icon from "../../components/Icon";
import { ThemeButton } from "../../components/Navbar";
import NotificationBell from "../../components/NotificationBell";
import SiteBanner from "../../components/SiteBanner";
import Statement from "../../components/Statement";
import { Failure, Loading } from "../../components/States";
import { filesOf, type PageFile } from "../../constants/pageFiles";
import type { Page } from "../../frame/document";
import runTests, { type TestResult } from "../../frame/runTests";
import useAction from "../../hooks/useAction";
import useEditorSettings from "../../hooks/useEditorSettings";
import { loginPath } from "../../utils/nextPath";
import problemName from "../../utils/problemName";
import InterviewBar from "../Description/InterviewBar";
import ProblemNavigation from "../Description/list/ProblemNavigation";
import { KeepButtons, Notes } from "../Description/MyProblem";
import { ProblemDiscussion } from "../Description/ProblemPosts";
import editorOptions from "../Description/workspace/editorOptions";
import SettingsMenu from "../Description/workspace/SettingsMenu";
import SplitPane from "../Description/workspace/SplitPane";
import Tabs from "../Description/workspace/Tabs";
import { Files } from "../Questions/PageAnswer";
import { Answers } from "../Questions/QuestionView";
import Preview from "./Preview";
import TestResults from "./TestResults";
import usePageDraft from "./usePageDraft";

type PageQuestion = Extract<ShownQuestion, { type: "page" }>;

const TABS = [
  { id: "description", name: "Description", icon: "description" },
  { id: "solution", name: "Solution", icon: "code" },
  { id: "answers", name: "Your answers", icon: "history" },
  { id: "discuss", name: "Discuss", icon: "comment" },
  { id: "notes", name: "Notes", icon: "edit" },
] as const;

const RESULT_TABS = [
  { id: "page", name: "Your page", icon: "description" },
  { id: "tests", name: "Tests", icon: "testcase" },
] as const;

/** A problem whose solution is a page: files on the right, and below them the page itself and its tests, which run in this browser. In an interview, without anything that helps. */
function PageProblem({ problem, question, interview }: { problem: Problem; question: PageQuestion; interview?: Interview }) {
  const user = useUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const draft = usePageDraft(interview ? `${interview.id}.${problem._id}` : problem._id, question.files);
  const { files } = draft;
  const [resultTab, setResultTab] = useState<(typeof RESULT_TABS)[number]["id"]>("page");
  const [results, setResults] = useState<TestResult[]>([]);
  const [running, setRunning] = useState<"run" | "submit" | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const { run, error } = useAction();
  const controller = useRef<AbortController>();
  useEffect(() => () => controller.current?.abort(), []);

  const { library, setup, tests, version } = question;
  const page: Page = useMemo(() => ({ library, setup, files }), [library, setup, files]);
  const isTooLong = Object.values(files).some((text) => (text ?? "").length > MAX_PAGE_LENGTH);

  const put = (files: PageFiles) => {
    draft.put(files);
    setResults([]);
    setAttempt(null);
  };

  const start = async (what: "run" | "submit") => {
    if (running) return;
    if (what === "submit" && user === null) return navigate(loginPath(pathname));
    if (what === "submit" && (isTooLong || problem.isArchived)) return;
    controller.current = new AbortController();
    const { signal } = controller.current;
    setRunning(what);
    setResultTab("tests");
    setResults([]);
    setAttempt(null);
    await run(async () => {
      const results = await runTests(page, tests, { signal, onResult: setResults });
      if (signal.aborted || what === "run") return;
      setAttempt(await sendAnswer(problem._id, { type: "page", files, version, passed: results.map(({ isPassed }) => isPassed) }, { interviewId: interview?.id }));
      forgetSubmissions(queryClient);
      if (interview) forgetInterviews(queryClient);
    });
    setRunning(null);
  };

  const passed = results.filter(({ isPassed }) => isPassed).length;
  return (
    <div className="ws">
      <SiteBanner />
      <header className="ws-top">
        <nav className="flex items-center gap-1">
          <Link to="/" className="ws-logo">
            <Icon name="code" />
            CodeDex
          </Link>
          {!interview && <ProblemNavigation problem={problem} />}
        </nav>
        <div className="flex gap-1">
          <button className="ws-submit ws-run" disabled={running !== null} onClick={() => start("run")}>
            {running === "run" ? <span className="ws-spinner" /> : <Icon name="run" />}
            {running === "run" ? "Testing…" : "Run tests"}
          </button>
          <button className="ws-submit" disabled={running !== null || isTooLong || problem.isArchived} onClick={() => start("submit")}>
            {running === "submit" ? <span className="ws-spinner" /> : <Icon name="submit" />}
            {running === "submit" ? "Testing…" : "Submit"}
          </button>
        </div>
        <div className="flex items-center gap-1 justify-self-end">
          <span className="max-md:hidden">
            <ThemeButton />
          </span>
          <NotificationBell />
          <AccountMenu className="ws-link" />
        </div>
      </header>

      {interview && <InterviewBar interview={interview} problemId={problem._id} />}
      <main className="ws-main">
        <SplitPane direction="row" storageKey="codedex.split.main" initial={44} label="Width of the statement">
          <AboutPanel problem={problem} question={question} isAlone={interview !== undefined} onUse={put} />
          <SplitPane direction="column" storageKey="codedex.split.page" initial={52} label="Height of the editor">
            <FilesPanel problem={problem} library={library} draft={draft} onRun={() => start("run")} onSubmit={() => start("submit")} />
            <section className="ws-panel" aria-label="Result">
              <div className="ws-panel-header">
                <Tabs label="Result" active={resultTab} onChange={setResultTab} tabs={[...RESULT_TABS]} />
              </div>
              <div className="ws-scroll" role="tabpanel">
                {resultTab === "page" ? (
                  <Preview page={page} />
                ) : (
                  <div className="p-5">
                    <div role="status">
                      {attempt ? (
                        <Sent attempt={attempt} />
                      ) : running === null && results.length > 0 ? (
                        <p className={`mb-2 font-semibold ${passed === tests.length ? "ws-good" : "ws-bad"}`}>
                          {passed} of {tests.length} tests passed
                        </p>
                      ) : null}
                    </div>
                    {error && (
                      <p role="alert" className="ws-bad mb-2">
                        {error}
                      </p>
                    )}
                    {isTooLong && <p className="ws-bad mb-2">A file can have {MAX_PAGE_LENGTH.toLocaleString("en")} characters at most.</p>}
                    <TestResults tests={tests} results={results} isRunning={running !== null} />
                    <p className="ws-muted mt-3 text-sm">The tests run in your browser, so keep this tab open. That is also why this problem brings no coins.</p>
                  </div>
                )}
              </div>
            </section>
          </SplitPane>
        </SplitPane>
      </main>
    </div>
  );
}

function Sent({ attempt: { isRight, isSolve } }: { attempt: Attempt }) {
  if (!isRight) return <p className="ws-bad mb-2 font-semibold">Sent, but not all tests passed.</p>;
  return (
    <p className="ws-good mb-2 font-semibold">
      Solved!{!isSolve && <span className="ws-muted font-normal"> You have looked at the solution today, so it counts if you solve it again on another day.</span>}
    </p>
  );
}

/** `isAlone`: only the statement. */
function AboutPanel({ problem, question, isAlone, onUse }: { problem: Problem; question: PageQuestion; isAlone: boolean; onUse: (files: PageFiles) => void }) {
  const { hash } = useLocation();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(TABS.find(({ id }) => hash === `#${id}`)?.id ?? "description");
  const shown = isAlone ? "description" : tab;
  return (
    <section className="ws-panel" aria-label="Problem">
      <div className="ws-panel-header">
        <Tabs label="Problem" active={shown} onChange={setTab} tabs={isAlone ? [TABS[0]] : [...TABS]} />
      </div>
      <div className="ws-scroll p-5" role="tabpanel">
        {shown === "description" && (
          <>
            <h1 className="ws-title">{problemName(problem)}</h1>
            <div className="mb-5 mt-3 flex flex-wrap gap-2">
              <DifficultyChip difficulty={problem.difficulty} />
              {problem.isArchived && <span className="ws-chip">Archived</span>}
              {!isAlone && problem.tags?.map((tag) => (
                <Link key={tag} className="ws-chip" to={`/problems?tag=${encodeURIComponent(tag)}`}>
                  {tag}
                </Link>
              ))}
              {!isAlone && (
                <>
                  <Companies problem={problem} />
                  <KeepButtons problemId={problem._id} />
                </>
              )}
            </div>
            <Statement markdown={problem.description} />
          </>
        )}
        {shown === "solution" && <SolutionTab problemId={problem._id} onUse={onUse} />}
        {shown === "answers" && <Answers problemId={problem._id} question={question} onUse={(answer) => answer.type === "page" && onUse(answer.files)} />}
        {shown === "discuss" && <ProblemDiscussion problem={problem} />}
        {shown === "notes" && <Notes problemId={problem._id} />}
      </div>
    </section>
  );
}

/** Only for those who have sent something. From then on, it can always be read. */
function SolutionTab({ problemId, onUse }: { problemId: string; onUse: (files: PageFiles) => void }) {
  const user = useUser();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const attempts = useQuery(attemptsQuery(user?.id, problemId, 1));
  const latest = attempts.data?.items[0];
  const { data: attempt, ...query } = useQuery({ ...attemptQuery(user?.id, latest?.id ?? ""), enabled: latest !== undefined });

  if (user === null || attempts.data?.items.length === 0) return <p className="ws-muted">You can look at the solution once you have submitted a page of your own. It doesn't have to pass all tests.</p>;
  const failure = attempts.error ?? query.error;
  if (!attempt) return failure ? <Failure error={failure} onRetry={() => (attempts.error ? attempts.refetch() : query.refetch())} /> : <Loading rows={3} />;
  const { review } = attempt;
  if (!review) {
    return (
      <>
        <p className="mb-3">If you look at it now, solving this problem counts again from tomorrow on.</p>
        <button
          className="btn btn-sm"
          disabled={isBusy}
          onClick={() =>
            run(async () => {
              await revealAnswer(attempt.id);
              await forgetSubmissions(queryClient);
            })
          }
        >
          Show the solution
        </button>
        {error && (
          <p role="alert" className="ws-bad mt-3">
            {error}
          </p>
        )}
      </>
    );
  }
  return (
    <>
      <Statement markdown={review.explanation} />
      {review.solution && (
        <div className="mt-6">
          <Files files={review.solution} />
          <button
            className="btn btn-sm"
            onClick={() => {
              if (window.confirm("Replace your files with the solution?")) onUse(review.solution!);
            }}
          >
            Put it into the editor
          </button>
        </div>
      )}
    </>
  );
}

type FilesPanelProps = { problem: Problem; library: PageQuestion["library"]; draft: ReturnType<typeof usePageDraft>; onRun: () => void; onSubmit: () => void };

function FilesPanel({ problem, library, draft, onRun, onSubmit }: FilesPanelProps) {
  const { files, isChanged, change, reset } = draft;
  const [settings, changeSettings] = useEditorSettings();
  const offered = filesOf(files, library);
  const [active, setActive] = useState<PageFile>(files.js !== undefined ? "js" : files.css !== undefined ? "css" : "html");
  const file = offered.find(({ id }) => id === active) ?? offered[0];

  // The editor keeps the first functions it gets, which would test old files
  const latest = useRef({ onRun, onSubmit });
  useEffect(() => {
    latest.current = { onRun, onSubmit };
  });
  const onMount: OnMount = (editor, monaco) => {
    editor.addAction({ id: "codedex.submit", label: "Submit", keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter], run: () => latest.current.onSubmit() });
    editor.addAction({ id: "codedex.run", label: "Run tests", keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Quote], run: () => latest.current.onRun() });
  };

  return (
    <section className="ws-panel" aria-label="Code">
      <div className="ws-panel-header">
        <Tabs label="Files" active={file.id} onChange={setActive} tabs={offered.map(({ id, name }) => ({ id, name, icon: "code" as const }))} />
        <div className="ml-auto flex items-center gap-1">
          <button
            className="ws-icon-button"
            title="Back to the files from the start"
            aria-label="Back to the files from the start"
            disabled={!isChanged}
            onClick={() => {
              if (window.confirm("Replace all of your files with those from the start?")) reset();
            }}
          >
            <Icon name="reset" />
          </button>
          <SettingsMenu settings={settings} onChange={changeSettings} />
        </div>
      </div>
      <div className="min-h-0 flex-1" role="tabpanel">
        <Editor
          // One path per file, so that each keeps its own undo history
          path={`page.${problem._id}.${file.id}`}
          language={file.monaco}
          value={files[file.id]}
          theme={settings.theme}
          loading={<span className="ws-muted">Loading the editor…</span>}
          onMount={onMount}
          onChange={(text = "") => text !== files[file.id] && change(file.id, text)}
          options={{ ...editorOptions(settings), ariaLabel: `${file.name} editor` }}
        />
      </div>
      <div className="ws-footer">
        <span>{isChanged ? "Saved in this browser" : "As it was at the start"}</span>
        {library === "react" && <span className="ml-auto">React 18, with JSX</span>}
      </div>
    </section>
  );
}

export default PageProblem;
