import { MAX_INPUT_LENGTH } from "codedex-shared/contracts";
import { useState, DragEvent } from "react";
import ReactAce from "react-ace";
import ReactMarkdown from "react-markdown";

import "ace-builds/src-noconflict/theme-monokai";
import "ace-builds/src-noconflict/ace";
import "ace-builds/src-noconflict/mode-c_cpp";
import "ace-builds/src-noconflict/mode-golang";
import "ace-builds/src-noconflict/mode-java";
import "ace-builds/src-noconflict/mode-javascript";
import "ace-builds/src-noconflict/mode-kotlin";
import "ace-builds/src-noconflict/mode-mysql";
import "ace-builds/src-noconflict/mode-pgsql";
import "ace-builds/src-noconflict/mode-python";
import "ace-builds/src-noconflict/mode-sh";
import "ace-builds/src-noconflict/mode-typescript";
import "ace-builds/src-noconflict/ext-language_tools";
import "ace-builds/src-noconflict/theme-github";
import "ace-builds/src-noconflict/theme-github_dark";
import "ace-builds/src-noconflict/theme-tomorrow";
import "ace-builds/src-noconflict/theme-kuroir";
import "ace-builds/src-noconflict/theme-twilight";
import "ace-builds/src-noconflict/theme-xcode";
import "ace-builds/src-noconflict/theme-textmate";
import "ace-builds/src-noconflict/theme-solarized_dark";
import "ace-builds/src-noconflict/theme-solarized_light";
import "ace-builds/src-noconflict/theme-terminal";

import { Problem } from "../../api";
import RunText from "../../components/RunText";
import LoadedNotice from "../../components/LoadedNotice";
import SubmissionList from "../../components/SubmissionList";
import SubmissionStatus from "../../components/SubmissionStatus";
import Themes from "../../constants/Themes";
import useEditorSettings from "../../hooks/useEditorSettings";
import useSavedToggle from "../../hooks/useSavedToggle";
import type { Run } from "../../hooks/useRun";
import type { Solution } from "../../hooks/useSolution";
import type { Submission } from "../../hooks/useSubmission";
import { formulas } from "../../utils/formulas";
import toImageUrl from "../../utils/imageUrl";
import problemName from "../../utils/problemName";
import { DesignChecklist } from "./MyProblem";

// react-ace is a CommonJS package. Vite gives us all of it, with the editor in `default`, unlike what its types say.
const AceEditor = (ReactAce as unknown as { default?: typeof ReactAce }).default ?? ReactAce;

type themeStyle = {
  themeName: string;
  value: string;
};

type ClassicDescriptionProps = {
  /** Without it, there is no editorial */
  hasHelp: boolean;
  problem: Problem;
  solution: Solution;
  submission: Submission;
  run: Run;
  onLeaveClassic: () => void;
};

function ClassicDescription({
  hasHelp,
  problem,
  solution,
  submission: { state: submission, start: submit },
  run: { state: runState, start: startRun },
  onLeaveClassic,
}: ClassicDescriptionProps) {
  const { languages, language, editorMode, code, setLanguage, setCode } = solution;

  const [{ scopeLines }] = useEditorSettings();
  const [activeTab, setActiveTab] = useState("statement");
  const [leftWidth, setLeftWidth] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [theme, setTheme] = useState("monokai");
  const [testCaseTab, setTestCaseTab] = useState("input");
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);
  const [input, setInput] = useState("");
  // Some drawings are black on transparent, which is hard to see on our dark background
  const [whiteImages, setWhiteImages] = useSavedToggle("codedex.whiteImageBackground", true);

  const markdown =
    activeTab === "editorial"
      ? problem.editorial || "There is no editorial yet."
      : `# ${problemName(problem)}\n\n${problem.description}`;

  const hasImages = activeTab !== "submissions" && /!\[[^\]]*\]\(/.test(markdown);

  const isBusy = submission.phase === "judging" || runState.phase === "judging";
  const canSubmit = language !== undefined && code.trim() !== "" && !isBusy && !problem.isArchived;

  const onSubmit = () => {
    if (canSubmit) submit({ problemId: problem._id, language, code });
  };

  const onRun = () => {
    if (!canSubmit) return;
    setIsConsoleOpen(true);
    setTestCaseTab("output");
    startRun({ problemId: problem._id, language, code, input: input || undefined });
  };

  const startDragging = (e: DragEvent<HTMLDivElement>) => {
    setIsDragging(true);
    e.preventDefault();
  };

  const stopDragging = () => {
    if (isDragging) {
      setIsDragging(false);
    }
  };

  const onDrag = (e: DragEvent<HTMLDivElement>) => {
    if (!isDragging) return;

    const newLeftWidth = (e.clientX / window.innerWidth) * 100;
    if (newLeftWidth > 10 && newLeftWidth < 90) {
      setLeftWidth(newLeftWidth);
    }
  };

  const isActiveTab = (tabName: string) => {
    if (activeTab === tabName) {
      return "tab tab-active";
    } else {
      return "tab";
    }
  };

  const isInputTabActive = (tabName: string) => {
    if (testCaseTab === tabName) {
      return "tab tab-active";
    } else {
      return "tab";
    }
  };

  return (
    <div
      className="flex w-screen h-screen"
      onMouseMove={onDrag}
      onMouseUp={stopDragging}
    >
      <div
        className="leftPanel h-full overflow-auto"
        style={{ width: `${leftWidth}%` }}
      >
        <div role="tablist" className="tabs tabs-boxed w-3/5">
          <a
            onClick={() => setActiveTab("statement")}
            role="tab"
            className={isActiveTab("statement")}
          >
            Problem Statement
          </a>
          {hasHelp && (
            <a
              onClick={() => setActiveTab("editorial")}
              role="tab"
              className={isActiveTab("editorial")}
            >
              Editorial
            </a>
          )}
          <a
            onClick={() => setActiveTab("submissions")}
            role="tab"
            className={isActiveTab("submissions")}
          >
            Submissions
          </a>
        </div>

        {hasImages && (
          <label className="flex w-fit items-center gap-2 px-[20px] pt-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              className="toggle toggle-success toggle-sm"
              checked={whiteImages}
              onChange={(e) => setWhiteImages(e.target.checked)}
            />
            White background behind images
          </label>
        )}

        <div
          className={`markdownViewer p-[20px] basis-1/2 ${whiteImages ? "[&_img]:bg-white" : ""}`}
        >
          {activeTab === "submissions" ? (
            <SubmissionList problemId={problem._id} pages="here" />
          ) : (
            // Safe as it is: ReactMarkdown shows HTML as text and drops javascript: links
            <>
              <ReactMarkdown components={formulas} urlTransform={toImageUrl}>{markdown}</ReactMarkdown>
              {activeTab === "editorial" && <DesignChecklist problem={problem} />}
            </>
          )}
        </div>
      </div>

      <div
        className="divider cursor-col-resize w-[5px] bg-slate-200 h-full"
        onMouseDown={startDragging}
      ></div>

      <div
        className="rightPanel h-full overflow-auto"
        style={{ width: `${100 - leftWidth}%` }}
      >
        <div className="flex gap-x-1.5 justify-start items-center px-4 py-2">
          <div>
            <button
              className="btn btn-success btn-sm"
              disabled={!canSubmit}
              onClick={onSubmit}
            >
              Submit
            </button>
          </div>
          <div>
            <button className="btn btn-warning btn-sm" disabled={!canSubmit} onClick={onRun}>
              Run Code
            </button>
          </div>
          <div>
            <select
              className="select select-info w-full select-sm max-w-xs"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {languages.map((language) => (
                <option key={language.value} value={language.value}>
                  {" "}
                  {language.languageName}{" "}
                </option>
              ))}
            </select>
          </div>
          <div>
            <select
              className="select select-info w-full select-sm max-w-xs"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            >
              {Themes.map((theme: themeStyle) => (
                <option key={theme.value} value={theme.value}>
                  {" "}
                  {theme.themeName}{" "}
                </option>
              ))}
            </select>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onLeaveClassic}>
            New editor
          </button>
        </div>

        <LoadedNotice loaded={solution.loaded} />
        <div className="editorContainer">
          <AceEditor
            mode={editorMode}
            value={code}
            onChange={setCode}
            theme={theme}
            name="codeEditor"
            className="editor"
            style={{ width: "100%", minHeight: "550px" }}
            setOptions={{
              enableBasicAutocompletion: true,
              enableLiveAutocompletion: true,
              showLineNumbers: true,
              fontSize: 16,
              displayIndentGuides: scopeLines,
              useWorker: false, // would load a file that isn't there
            }}
          />
        </div>
        <SubmissionStatus state={submission} />
        {/* Collapsable test case part */}
        <div className="collapse bg-base-200 rounded-none">
          <input
            type="checkbox"
            className="peer"
            aria-label="Console"
            checked={isConsoleOpen}
            onChange={(e) => setIsConsoleOpen(e.target.checked)}
          />
          <div className="collapse-title bg-primary text-primary-content peer-checked:bg-secondary peer-checked:text-secondary-content">
            Console
          </div>
          <div className="collapse-content bg-primary text-primary-content peer-checked:bg-secondary peer-checked:text-secondary-content">
            <div role="tablist" className="tabs tabs-boxed w-3/5 mb-4">
              <a
                onClick={() => setTestCaseTab("input")}
                role="tab"
                className={isInputTabActive("input")}
              >
                Input
              </a>
              <a
                onClick={() => setTestCaseTab("output")}
                role="tab"
                className={isInputTabActive("output")}
              >
                Output
              </a>
            </div>

            {testCaseTab === "input" ? (
              <textarea
                rows={4}
                aria-label="Input"
                placeholder="Leave this empty to run the sample tests"
                maxLength={MAX_INPUT_LENGTH}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="w-full bg-neutral text-white rounded-md resize-none p-2 font-mono"
              />
            ) : (
              <RunText state={runState} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ClassicDescription;
