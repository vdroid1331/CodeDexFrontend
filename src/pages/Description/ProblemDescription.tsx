import { useState, DragEvent } from "react";
import AceEditor from "react-ace";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";

import "ace-builds/src-noconflict/theme-monokai";
import "ace-builds/src-noconflict/ace";
import "ace-builds/src-noconflict/mode-c_cpp";
import "ace-builds/src-noconflict/mode-java";
import "ace-builds/src-noconflict/mode-python";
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
import { PROBLEM_SERVICE_URL } from "../../api/config";
import SubmissionStatus from "../../components/SubmissionStatus";
import Languages from "../../constants/Languages";
import Themes from "../../constants/Themes";
import useSavedToggle from "../../hooks/useSavedToggle";
import useSubmission from "../../hooks/useSubmission";

type themeStyle = {
  themeName: string;
  value: string;
};

/** Saved images are on the problem service, with addresses like /images/two-sum-1.png */
function toImageUrl(url: string) {
  return url.startsWith("/images/") ? PROBLEM_SERVICE_URL + url : defaultUrlTransform(url);
}

function Description({ problem }: { problem: Problem }) {
  // Only languages this problem has driver code for can be judged
  const languages = Languages.filter(({ value }) =>
    problem.codeStubs.some((stub) => stub.language === value)
  );

  const [activeTab, setActiveTab] = useState("statement");
  const [leftWidth, setLeftWidth] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [language, setLanguage] = useState(languages[0]?.value ?? "");
  const [theme, setTheme] = useState("monokai");
  const [testCaseTab, setTestCaseTab] = useState("input");
  // Kept per language, so that switching back and forth doesn't lose anything
  const [codeByLanguage, setCodeByLanguage] = useState<Record<string, string>>({});
  const { state: submission, submit } = useSubmission();
  // Some drawings are black on transparent, which is hard to see on our dark background
  const [whiteImages, setWhiteImages] = useSavedToggle("codedex.whiteImageBackground", true);

  const code =
    codeByLanguage[language] ??
    problem.codeStubs.find((stub) => stub.language === language)?.userSnippet ??
    "";

  const markdown =
    activeTab === "editorial"
      ? problem.editorial || "There is no editorial yet."
      : `# ${problem.title}\n\n${problem.description}`;

  const hasImages = activeTab !== "submissions" && /!\[[^\]]*\]\(/.test(markdown);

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
          <a
            onClick={() => setActiveTab("editorial")}
            role="tab"
            className={isActiveTab("editorial")}
          >
            Editorial
          </a>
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
            <p>Your past submissions will appear here.</p>
          ) : (
            // Safe as it is: ReactMarkdown shows HTML as text and drops javascript: links
            <ReactMarkdown urlTransform={toImageUrl}>{markdown}</ReactMarkdown>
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
              disabled={submission.phase === "judging" || !code.trim()}
              onClick={() => submit(problem._id, language, code)}
            >
              Submit
            </button>
          </div>
          <div>
            <button className="btn btn-warning btn-sm" disabled title="Coming soon">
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
        </div>

        <div className="editorContainer">
          <AceEditor
            mode={Languages.find(({ value }) => value === language)?.editorMode ?? "text"}
            value={code}
            onChange={(value) =>
              setCodeByLanguage((current) => ({ ...current, [language]: value }))
            }
            theme={theme}
            name="codeEditor"
            className="editor"
            style={{ width: "100%", minHeight: "550px" }}
            setOptions={{
              enableBasicAutocompletion: true,
              enableLiveAutocompletion: true,
              showLineNumbers: true,
              fontSize: 16,
            }}
          />
        </div>
        <SubmissionStatus state={submission} />
        {/* Collapsable test case part */}
        <div className="collapse bg-base-200 rounded-none">
          <input type="checkbox" className="peer" />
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
                cols={70}
                className="bg-neutral text-white rounded-md resize-none"
              />
            ) : (
              <div className="w-12 h-8"></div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Description;
