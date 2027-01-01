// Monaco from our own bundle instead of a CDN, with only the languages that solutions can have
import "monaco-editor/features/register.all.js";
import "monaco-editor/languages/definitions/cpp/register.js";
import "monaco-editor/languages/definitions/css/register.js";
import "monaco-editor/languages/definitions/go/register.js";
import "monaco-editor/languages/definitions/html/register.js";
import "monaco-editor/languages/definitions/java/register.js";
import "monaco-editor/languages/definitions/javascript/register.js";
import "monaco-editor/languages/definitions/kotlin/register.js";
import "monaco-editor/languages/definitions/mysql/register.js";
import "monaco-editor/languages/definitions/pgsql/register.js";
import "monaco-editor/languages/definitions/python/register.js";
import "monaco-editor/languages/definitions/shell/register.js";
import "monaco-editor/languages/definitions/typescript/register.js";

import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor/editor/editor.api.js";
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };

const token = (token: string, foreground: string, fontStyle?: string) => ({ token, foreground, fontStyle });

monaco.editor.defineTheme("codedex-dark", {
  base: "vs-dark",
  inherit: true,
  rules: [
    token("comment", "7d8590", "italic"),
    token("keyword", "c792ea"),
    token("string", "a5d6a7"),
    token("number", "f7a86c"),
    token("type", "6cc7f5"),
    token("identifier", "e6e6e6"),
    token("delimiter", "a8b0bb"),
  ],
  colors: {
    "editor.background": "#1f1f22",
    "editor.lineHighlightBackground": "#29292e",
    "editor.lineHighlightBorder": "#00000000",
    "editorLineNumber.foreground": "#5b5b63",
    "editorLineNumber.activeForeground": "#c9c9d0",
    "editorIndentGuide.background1": "#2f2f35",
    "editor.selectionBackground": "#3b4f7a",
    "editorWidget.background": "#29292e",
    "editorCursor.foreground": "#f0f0f2",
  },
});

monaco.editor.defineTheme("codedex-monokai", {
  base: "vs-dark",
  inherit: true,
  rules: [
    token("comment", "88846f", "italic"),
    token("keyword", "f92672"),
    token("string", "e6db74"),
    token("number", "ae81ff"),
    token("type", "66d9ef"),
    token("identifier", "f8f8f2"),
    token("delimiter", "f8f8f2"),
  ],
  colors: {
    "editor.background": "#272822",
    "editor.lineHighlightBackground": "#31322b",
    "editor.lineHighlightBorder": "#00000000",
    "editorLineNumber.foreground": "#75715e",
  },
});

monaco.editor.defineTheme("codedex-light", {
  base: "vs",
  inherit: true,
  rules: [
    token("comment", "6a737d", "italic"),
    token("keyword", "8b3fc7"),
    token("string", "0f7b3e"),
    token("number", "b45309"),
    token("type", "0369a1"),
  ],
  colors: {
    "editor.lineHighlightBackground": "#f5f6f8",
    "editor.lineHighlightBorder": "#00000000",
    "editorLineNumber.foreground": "#a4a9b3",
  },
});

loader.config({ monaco });
