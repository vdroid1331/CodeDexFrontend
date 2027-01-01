import type { editor } from "monaco-editor/editor/editor.api.js";

import type { EditorSettings } from "../../../hooks/useEditorSettings";

/** How every editor for solutions looks. */
const editorOptions = (settings: EditorSettings): editor.IStandaloneEditorConstructionOptions => ({
  fontSize: settings.fontSize,
  lineHeight: 1.6,
  fontFamily: "'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace",
  tabSize: settings.tabSize,
  detectIndentation: false,
  wordWrap: settings.wordWrap ? "on" : "off",
  minimap: { enabled: false },
  automaticLayout: true,
  scrollBeyondLastLine: false,
  smoothScrolling: true,
  cursorSmoothCaretAnimation: "on",
  bracketPairColorization: { enabled: true },
  guides: { indentation: settings.scopeLines, bracketPairs: settings.scopeLines && "active" },
  padding: { top: 12, bottom: 12 },
  lineNumbersMinChars: 3,
  scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
  overviewRulerLanes: 0,
  hideCursorInOverviewRuler: true,
  fixedOverflowWidgets: true,
});

export default editorOptions;
