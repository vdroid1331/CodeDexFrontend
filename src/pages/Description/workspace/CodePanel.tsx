import "../../../utils/monaco";

import Editor, { OnMount } from "@monaco-editor/react";
import { type Language, PAIR_DOCUMENT } from "codedex-shared/contracts";
import type { editor } from "monaco-editor/editor/editor.api.js";
import { useEffect, useRef, useState } from "react";

import { MonacoBinding } from "y-monaco";
import { UndoManager } from "yjs";

import LoadedNotice from "../../../components/LoadedNotice";
import type { Pair } from "../../../hooks/usePairRoom";
import type { Solution } from "../../../hooks/useSolution";
import Icon from "../../../components/Icon";
import { EditorSettings, FONT_SIZES, TAB_SIZES, THEMES } from "../../../hooks/useEditorSettings";

type CodePanelProps = {
  /** If the code belongs to a room */
  pair?: Pair;
  solution: Solution;
  settings: EditorSettings;
  onChangeSettings: (changes: Partial<EditorSettings>) => void;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onSubmit: () => void;
  onRun: () => void;
};

const COMMAND_KEY = /Mac/.test(navigator.userAgent) ? "⌘" : "Ctrl";

function CodePanel(props: CodePanelProps) {
  const { pair, solution, settings, onChangeSettings, isExpanded, onToggleExpanded, onSubmit, onRun } = props;
  const [position, setPosition] = useState({ line: 1, column: 1 });
  const [mounted, setMounted] = useState<editor.IStandaloneCodeEditor | null>(null);
  usePairEditor(mounted, pair, solution.language);

  // The editor keeps the first functions it gets, which would send old code
  const latest = useRef({ onSubmit, onRun });
  useEffect(() => {
    latest.current = { onSubmit, onRun };
  });

  const onMount: OnMount = (editor, monaco) => {
    editor.addAction({
      id: "codedex.submit",
      label: "Submit",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      run: () => latest.current.onSubmit(),
    });
    editor.addAction({
      id: "codedex.run",
      label: "Run",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Quote],
      run: () => latest.current.onRun(),
    });
    editor.onDidChangeCursorPosition(({ position }) =>
      setPosition({ line: position.lineNumber, column: position.column })
    );
    // The editor may still have older text for this language, from an earlier visit
    if (!pair && editor.getValue() !== solution.code) editor.setValue(solution.code);
    setMounted(editor);
  };

  const reset = () => {
    if (window.confirm(pair ? "Replace the code of everyone with the starter code?" : "Replace your code with the starter code?")) solution.reset();
  };

  return (
    <section className="ws-panel" aria-label="Code">
      <div className="ws-panel-header">
        <span className="ws-panel-name">
          <Icon name="code" />
          Code
        </span>
      </div>

      <div className="ws-toolbar">
        <select
          className="ws-select"
          aria-label="Language"
          value={solution.language}
          onChange={(e) => solution.setLanguage(e.target.value)}
        >
          {solution.languages.map(({ value, languageName }) => (
            <option key={value} value={value}>
              {languageName}
            </option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-1">
          <button className="ws-icon-button" title="Back to the starter code" aria-label="Back to the starter code" disabled={!solution.isChanged} onClick={reset}>
            <Icon name="reset" />
          </button>
          <SettingsMenu settings={settings} onChange={onChangeSettings} />
          <button
            className="ws-icon-button"
            title={isExpanded ? "Smaller editor" : "Bigger editor"}
            aria-label={isExpanded ? "Smaller editor" : "Bigger editor"}
            onClick={onToggleExpanded}
          >
            <Icon name={isExpanded ? "collapse" : "expand"} />
          </button>
        </div>
      </div>

      <LoadedNotice loaded={solution.loaded} />

      <div className="min-h-0 flex-1">
        <Editor
          // One path per language, so that each keeps its own undo history
          path={`${solution.path}.${solution.language}`}
          language={solution.monacoLanguage}
          // In a room, the shared document changes the text
          value={pair ? undefined : solution.code}
          theme={settings.theme}
          loading={<span className="ws-muted">Loading the editor…</span>}
          onMount={onMount}
          onChange={(value) => solution.setCode(value ?? "")}
          options={{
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
            ariaLabel: "Code editor",
          }}
        />
      </div>

      <div className="ws-footer">
        <span>{pair ? "Shared with everyone in the room" : solution.isChanged ? "Saved in this browser" : "Starter code"}</span>
        <span className="ml-auto">{COMMAND_KEY} ' to run · {COMMAND_KEY} Enter to submit</span>
        {mounted && (
          <span className="tabular-nums">
            Ln {position.line}, Col {position.column}
          </span>
        )}
      </div>
    </section>
  );
}

/** Connects the editor with the code of a room, and shows where the others are. */
function usePairEditor(editor: editor.IStandaloneCodeEditor | null, pair: Pair | undefined, language: Language | undefined) {
  const doc = pair?.doc;
  const awareness = pair?.awareness;
  useEffect(() => {
    // By now, the editor has switched to the text of this language
    const model = editor?.getModel();
    if (!editor || !model || !doc || !awareness || !language) return;
    const text = doc.getText(PAIR_DOCUMENT.code(language));
    model.setEOL(0); // positions have to be the same on every system
    const binding = new MonacoBinding(text, model, new Set([editor]), awareness);
    // Undoes only what was written here. That of the editor would also undo the others
    const undo = new UndoManager(text, { trackedOrigins: new Set([binding]) });
    const keys = editor.onKeyDown((e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      const key = e.browserEvent.key.toLowerCase();
      const isRedo = (key === "z" && e.shiftKey) || key === "y";
      if (!isRedo && key !== "z") return;
      e.preventDefault();
      e.stopPropagation();
      if (isRedo) undo.redo();
      else undo.undo();
    });
    return () => {
      keys.dispose();
      undo.destroy();
      binding.destroy();
    };
  }, [editor, doc, awareness, language]);
}

type SettingsMenuProps = { settings: EditorSettings; onChange: (changes: Partial<EditorSettings>) => void };

function SettingsMenu({ settings, onChange }: SettingsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={root} className="relative">
      <button
        className="ws-icon-button"
        title="Editor settings"
        aria-label="Editor settings"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Icon name="settings" />
      </button>
      {isOpen && (
        <div className="ws-menu" role="group" aria-label="Editor settings">
          <label>
            Theme
            <select className="ws-select" value={settings.theme} onChange={(e) => onChange({ theme: e.target.value })}>
              {THEMES.map(({ value, name }) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Font size
            <select className="ws-select" value={settings.fontSize} onChange={(e) => onChange({ fontSize: Number(e.target.value) })}>
              {FONT_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} px
                </option>
              ))}
            </select>
          </label>
          <label>
            Tab size
            <select className="ws-select" value={settings.tabSize} onChange={(e) => onChange({ tabSize: Number(e.target.value) })}>
              {TAB_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} spaces
                </option>
              ))}
            </select>
          </label>
          <label>
            Wrap long lines
            <input type="checkbox" checked={settings.wordWrap} onChange={(e) => onChange({ wordWrap: e.target.checked })} />
          </label>
          <label>
            Scope lines
            <input type="checkbox" checked={settings.scopeLines} onChange={(e) => onChange({ scopeLines: e.target.checked })} />
          </label>
        </div>
      )}
    </div>
  );
}

export default CodePanel;
