import "../../utils/monaco";

import Editor from "@monaco-editor/react";
import { type Language, LANGUAGE_INFO } from "codedex-shared/contracts";

import useEditorSettings from "../../hooks/useEditorSettings";

/** Code that can be read and copied, but not changed. */
function CodeView({ id, language, code }: { id: string; language: Language; code: string }) {
  const [{ theme, fontSize, tabSize, wordWrap, scopeLines }] = useEditorSettings();
  const height = Math.min(code.split("\n").length, 30) * fontSize * 1.6 + 28;
  return (
    <Editor
      height={height}
      path={`submission.${id}`}
      language={LANGUAGE_INFO[language].monaco}
      value={code}
      theme={theme}
      loading={<span className="ws-muted">Loading the code…</span>}
      options={{
        readOnly: true,
        domReadOnly: true,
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
        renderLineHighlight: "none",
        padding: { top: 12, bottom: 12 },
        lineNumbersMinChars: 3,
        overviewRulerLanes: 0,
        // The page scrolls on when the code can't
        scrollbar: { alwaysConsumeMouseWheel: false, verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
        ariaLabel: "Submitted code",
      }}
    />
  );
}

export default CodeView;
