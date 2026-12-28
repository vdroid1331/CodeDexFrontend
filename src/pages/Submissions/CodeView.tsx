import "../../utils/monaco";

import Editor from "@monaco-editor/react";
import type { Language } from "codedex-shared/contracts";

import Languages from "../../constants/Languages";
import useEditorSettings from "../../hooks/useEditorSettings";

/** Code that can be read and copied, but not changed. */
function CodeView({ id, language, code }: { id: string; language: Language; code: string }) {
  const [{ theme, fontSize, tabSize, wordWrap }] = useEditorSettings();
  const height = Math.min(code.split("\n").length, 30) * fontSize * 1.6 + 28;
  return (
    <Editor
      height={height}
      path={`submission.${id}`}
      language={Languages.find(({ value }) => value === language)?.monacoLanguage}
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
