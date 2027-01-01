import "../../../utils/monaco";

import Editor from "@monaco-editor/react";
import { type Language, LANGUAGE_INFO } from "codedex-shared/contracts";

import useEditorSettings from "../../../hooks/useEditorSettings";

type CodeEditorProps = { path: string; label: string; /** `monaco` is for languages that the judge doesn't know */ language?: Language; monaco?: string; value: string; onChange: (value: string) => void; hint?: string };

/** As high as its code. */
function CodeEditor({ path, label, language, monaco, value, onChange, hint }: CodeEditorProps) {
  const [{ theme, fontSize, tabSize, wordWrap, scopeLines }] = useEditorSettings();
  const lines = Math.min(Math.max(value.split("\n").length + 1, 4), 26);
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1 font-medium">{label}</p>
      {hint && <p className="ws-muted mb-2 text-sm">{hint}</p>}
      <div className="admin-editor">
        <Editor
          height={Math.ceil(lines * fontSize * 1.6 + 16)}
          path={path}
          language={language ? LANGUAGE_INFO[language].monaco : monaco}
          value={value}
          onChange={(value = "") => onChange(value)}
          theme={theme}
          loading={<span className="ws-muted">Loading the editor…</span>}
          options={{
            ariaLabel: label,
            fontSize,
            lineHeight: 1.6,
            fontFamily: "'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace",
            tabSize,
            detectIndentation: false,
            wordWrap: wordWrap ? "on" : "off",
            guides: { indentation: scopeLines },
            minimap: { enabled: false },
            automaticLayout: true,
            scrollBeyondLastLine: false,
            padding: { top: 8, bottom: 8 },
            lineNumbersMinChars: 3,
            overviewRulerLanes: 0,
            fixedOverflowWidgets: true,
            // The page scrolls on when the code can't
            scrollbar: { alwaysConsumeMouseWheel: false, verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
          }}
        />
      </div>
    </div>
  );
}

export default CodeEditor;
