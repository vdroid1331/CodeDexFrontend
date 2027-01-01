import "../../utils/monaco";

import Editor, { type OnMount } from "@monaco-editor/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PageTest, ProjectDetails, ProjectMilestone, SavedWorkspace, WorkspaceFiles } from "codedex-shared/contracts";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router";

import { projectQuery, saveResults, workspaceQuery } from "../../api/learn";
import { useUser } from "../../api/session";
import AccountMenu from "../../components/AccountMenu";
import Icon from "../../components/Icon";
import { ThemeButton } from "../../components/Navbar";
import SiteBanner from "../../components/SiteBanner";
import Statement from "../../components/Statement";
import { Failure, Loading } from "../../components/States";
import type { AnyPage } from "../../frame/document";
import runTests, { type TestResult } from "../../frame/runTests";
import useAction from "../../hooks/useAction";
import useEditorSettings from "../../hooks/useEditorSettings";
import useTitle from "../../hooks/useTitle";
import { loginPath } from "../../utils/nextPath";
import editorOptions from "../Description/workspace/editorOptions";
import SettingsMenu from "../Description/workspace/SettingsMenu";
import SplitPane from "../Description/workspace/SplitPane";
import Tabs from "../Description/workspace/Tabs";
import { ArticleRows, DoneMark } from "../Learn/parts";
import Preview from "../Pages/Preview";
import TestResults from "../Pages/TestResults";
import download from "./download";
import FileTree from "./FileTree";
import languageOf from "./languageOf";
import useWorkspace, { type SaveState } from "./useWorkspace";

type BrowserProject = ProjectDetails & { workspace: NonNullable<ProjectDetails["workspace"]> };
type Draft = ReturnType<typeof useWorkspace>;

function WorkspacePage() {
  const { slug = "" } = useParams();
  const user = useUser();
  const userId = user === null ? null : user?.id;
  const project = useQuery(projectQuery(userId, slug));
  const saved = useQuery(workspaceQuery(userId, slug));
  useTitle(project.data?.title);

  const error = project.error ?? saved.error;
  const { data } = project;
  if (data?.workspace && (userId === null || saved.data)) return <Workspace key={`${userId} ${slug}`} project={data as BrowserProject} saved={userId === null ? null : saved.data!} />;
  return (
    <main className="page">
      {error ? (
        <Failure error={error} onRetry={() => (project.error ? project.refetch() : saved.refetch())} />
      ) : data && !data.workspace ? (
        <p>
          This project is built on your own computer.{" "}
          <Link className="link" to={`/projects/${slug}`}>
            Go to it
          </Link>
        </p>
      ) : (
        <Loading />
      )}
    </main>
  );
}

const isDone = ({ checklist }: ProjectMilestone) => checklist.every(({ isChecked }) => isChecked);
const testsOf = (milestone: ProjectMilestone): PageTest[] => milestone.tests ?? [];

const RESULT_TABS = [
  { id: "page", name: "Your page", icon: "description" },
  { id: "tests", name: "Tests", icon: "testcase" },
] as const;

function Workspace({ project, saved }: { project: BrowserProject; saved: SavedWorkspace | null }) {
  const { slug, title, milestones, workspace } = project;
  const queryClient = useQueryClient();
  const draft = useWorkspace({ slug, start: workspace.files, saved });
  const { files } = draft;
  const [milestoneId, setMilestoneId] = useState(() => (milestones.find((milestone) => !isDone(milestone)) ?? milestones[0]).id);
  const [resultTab, setResultTab] = useState<(typeof RESULT_TABS)[number]["id"]>("page");
  const [results, setResults] = useState<Record<string, TestResult[]>>({});
  const [running, setRunning] = useState<string | null>(null);
  const { run, error } = useAction();
  const controller = useRef<AbortController>();
  useEffect(() => () => controller.current?.abort(), []);

  const page: AnyPage = useMemo(() => ({ workspace: files, setup: workspace.setup }), [files, workspace.setup]);
  const milestone = milestones.find(({ id }) => id === milestoneId)!;

  const put = (files: WorkspaceFiles) => {
    // What is running tests the old files
    controller.current?.abort();
    draft.put(files);
    setResults({});
  };

  const start = async (wanted: ProjectMilestone[]) => {
    if (running) return;
    controller.current = new AbortController();
    const { signal } = controller.current;
    setResultTab("tests");
    setResults({});
    await run(async () => {
      for (const { id, checklist, ...milestone } of wanted) {
        setRunning(id);
        const results = await runTests(page, testsOf({ id, checklist, ...milestone }), { signal, onResult: (results) => !signal.aborted && setResults((all) => ({ ...all, [id]: results })) });
        if (signal.aborted) return;
        const passed = checklist.filter((item, i) => results[i]?.isPassed && !item.isChecked).map(({ id }) => id);
        if (saved && passed.length > 0) await saveResults(queryClient, slug, id, passed);
      }
    });
    setRunning(null);
  };

  const next = milestones[milestones.indexOf(milestone) + 1] as ProjectMilestone | undefined;
  return (
    <div className="ws">
      <SiteBanner />
      <header className="ws-top">
        <nav className="flex min-w-0 items-center gap-1">
          <Link to="/" className="ws-logo" aria-label="CodeDex">
            <Icon name="code" />
            <span className="max-md:hidden">CodeDex</span>
          </Link>
          <Link to={`/projects/${slug}`} className="ws-link min-w-0">
            <Icon name="back" />
            <span className="truncate">{title}</span>
          </Link>
        </nav>
        <button className="ws-submit" disabled={running !== null} onClick={() => start([milestone])}>
          {running ? <span className="ws-spinner" /> : <Icon name="run" />}
          {running ? "Testing…" : "Run tests"}
        </button>
        <div className="flex items-center gap-1 justify-self-end">
          <span className="max-md:hidden">
            <ThemeButton />
          </span>
          <AccountMenu className="ws-link" />
        </div>
      </header>

      <main className="ws-main">
        <SplitPane direction="row" storageKey="codedex.split.main" initial={34} label="Width of the milestones">
          <section className="ws-panel" aria-label="Milestone">
            <div className="ws-toolbar gap-1">
              <select className="ws-select min-w-0 flex-1" aria-label="Milestone" value={milestoneId} onChange={(e) => setMilestoneId(e.target.value)}>
                {milestones.map((milestone, i) => (
                  <option key={milestone.id} value={milestone.id}>
                    {i + 1}. {milestone.title}
                    {isDone(milestone) ? " ✓" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="ws-scroll p-5" key={milestoneId}>
              <MilestoneText milestone={milestone} />
              {isDone(milestone) && next && (
                <button className="btn btn-primary btn-sm mt-5" onClick={() => setMilestoneId(next.id)}>
                  Next: {next.title}
                </button>
              )}
              {milestones.every(isDone) && (
                <p className="mt-5">
                  <b className="ws-good">All milestones are done.</b>{" "}
                  <Link className="link" to={`/projects/${slug}`}>
                    Show it to others
                  </Link>
                </p>
              )}
            </div>
          </section>
          <SplitPane direction="column" storageKey="codedex.split.page" initial={55} label="Height of the editor">
            <FilesPanel slug={slug} draft={draft} onChange={put} isGuest={saved === null} onRun={() => start([milestone])} />
            <section className="ws-panel" aria-label="Result">
              <div className="ws-panel-header">
                <Tabs label="Result" active={resultTab} onChange={setResultTab} tabs={[...RESULT_TABS]} />
              </div>
              <div className="ws-scroll" role="tabpanel">
                {resultTab === "page" ? (
                  <Preview page={page} />
                ) : (
                  <div className="p-5">
                    <Summary milestones={milestones} results={results} isRunning={running !== null} />
                    {error && (
                      <p role="alert" className="ws-bad mb-2">
                        {error}
                      </p>
                    )}
                    <TestResults tests={testsOf(milestone)} results={results[milestoneId] ?? []} isRunning={running === milestoneId} />
                    <button className="btn btn-sm mt-3" disabled={running !== null} onClick={() => start(milestones)}>
                      Test all milestones
                    </button>
                    <p className="ws-muted mt-3 text-sm">The tests run in your browser, so keep this tab open. What has passed once stays done.</p>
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

/** One line for each milestone that was tested. */
function Summary({ milestones, results, isRunning }: { milestones: ProjectMilestone[]; results: Record<string, TestResult[]>; isRunning: boolean }) {
  return (
    <div role="status" className="mb-2">
      {!isRunning &&
        milestones
          .filter(({ id }) => results[id])
          .map((milestone) => {
            const passed = results[milestone.id].filter(({ isPassed }) => isPassed).length;
            const total = testsOf(milestone).length;
            return (
              <p key={milestone.id} className={`font-semibold ${passed === total ? "ws-good" : "ws-bad"}`}>
                {milestone.title}: {passed} of {total} tests passed
              </p>
            );
          })}
    </div>
  );
}

function MilestoneText({ milestone: { title, text, checklist, hints, articles, problems } }: { milestone: ProjectMilestone }) {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="ws-title">{title}</h1>
      <Statement markdown={text} />
      <ul className="flex flex-col gap-2" aria-label="It is done when">
        {checklist.map(({ id, text, isChecked }) => (
          <li key={id} className="flex gap-2">
            <span className="w-5 flex-none">{isChecked ? <DoneMark name="Done" /> : <span className="ws-muted">○</span>}</span>
            <span className="min-w-0">{text}</span>
          </li>
        ))}
      </ul>
      {hints.map((hint, i) => (
        <details key={hint} className="text-sm">
          <summary className="ws-muted cursor-pointer">{hints.length > 1 ? `Hint ${i + 1}` : "Hint"}</summary>
          <div className="mt-2">
            <Statement markdown={hint} />
          </div>
        </details>
      ))}
      {articles.length > 0 && <ArticleRows articles={articles} />}
      {problems.length > 0 && (
        <div>
          <h2 className="mb-1 text-base font-semibold">Practise</h2>
          <ul>
            {problems.map(({ _id, slug, title }) => (
              <li key={_id}>
                <Link className="link" to={`/problems/${slug}`} target="_blank">
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

type FilesPanelProps = { slug: string; draft: Draft; onChange: (files: WorkspaceFiles) => void; isGuest: boolean; onRun: () => void };

function FilesPanel({ slug, draft, onChange, isGuest, onRun }: FilesPanelProps) {
  const { files, generation } = draft;
  const [settings, changeSettings] = useEditorSettings();
  const [wanted, setWanted] = useState(() => Object.keys(files).find((path) => /^src\/(main|App)\./.test(path)) ?? "index.html");
  const active = wanted in files ? wanted : Object.keys(files)[0];
  const { run, isBusy, error } = useAction();
  // Different each time the page opens, or the editor would show texts from the last time
  const [folder] = useState(() => `workspace/${Date.now()}`);

  const latest = useRef(onRun);
  useEffect(() => {
    latest.current = onRun;
  });
  const forget = useRef(() => {});
  useEffect(() => () => forget.current(), []);
  const onMount: OnMount = (editor, monaco) => {
    editor.addAction({ id: "codedex.run", label: "Run tests", keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter], run: () => latest.current() });
    forget.current = () => monaco.editor.getModels().forEach((model: { uri: { path: string }; dispose: () => void }) => model.uri.path.includes(folder) && model.dispose());
  };

  return (
    <section className="ws-panel" aria-label="Code">
      <div className="ws-panel-header">
        <span className="truncate px-3 text-sm" title={active}>
          {active}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button className="ws-link text-sm" onClick={() => download(files, slug)} title="All files as a ZIP, to go on at your computer">
            Download
          </button>
          <button
            className="ws-icon-button"
            title="Back to the files from the start"
            aria-label="Back to the files from the start"
            disabled={draft.state === "start" || isBusy}
            onClick={() => {
              if (window.confirm("Replace all of your files with those from the start? This can't be undone.")) run(draft.reset);
            }}
          >
            <Icon name="reset" />
          </button>
          <SettingsMenu settings={settings} onChange={changeSettings} />
        </div>
      </div>
      {draft.state === "conflict" && (
        <div role="alert" className="ws-warn m-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="min-w-0 flex-1">There are newer files, which another tab or device has saved. Which ones do you want?</span>
          <button className="btn btn-xs" disabled={isBusy} onClick={() => run(draft.takeNewer)}>
            The newer ones
          </button>
          <button className="btn btn-xs" disabled={isBusy} onClick={() => run(draft.keepMine)}>
            These here
          </button>
        </div>
      )}
      <div className="workspace-files">
        <FileTree
          files={files}
          active={active}
          onOpen={setWanted}
          onChange={(files, active) => {
            onChange(files);
            setWanted(active);
          }}
        />
        <div className="min-h-0 min-w-0 flex-1">
          <Editor
            path={`${folder}/${generation}/${active}`}
            language={languageOf(active)}
            value={files[active]}
            theme={settings.theme}
            loading={<span className="ws-muted">Loading the editor…</span>}
            onMount={onMount}
            onChange={(text = "") => text !== files[active] && onChange({ ...files, [active]: text })}
            options={{ ...editorOptions({ ...settings, tabSize: 2 }), ariaLabel: `${active} editor` }}
          />
        </div>
      </div>
      <div className="ws-footer">
        <SavedText state={draft.state} error={error || draft.error} isGuest={isGuest} slug={slug} onRetry={draft.retry} />
      </div>
    </section>
  );
}

const STATES: Record<SaveState, string> = { start: "As it was at the start", saved: "Saved", changed: "Not saved yet", saving: "Saving…", failed: "Not saved", conflict: "Not saved" };

function SavedText({ state, error, isGuest, slug, onRetry }: { state: SaveState; error: string; isGuest: boolean; slug: string; onRetry: () => void }) {
  return (
    <>
      <span data-state={state}>{isGuest && state === "saved" ? "Saved in this browser" : STATES[state]}</span>
      {state !== "conflict" && error && (
        <span role="alert" className="ws-bad min-w-0">
          {error}{" "}
          {state === "failed" && (
            <button className="link" onClick={onRetry}>
              Try again
            </button>
          )}
        </span>
      )}
      {isGuest && (
        <Link className="link ml-auto" to={loginPath(`/projects/${slug}/workspace`)}>
          Log in to keep it
        </Link>
      )}
    </>
  );
}

export default WorkspacePage;
