import { useSyncExternalStore } from "react";

import { readSaved, save } from "../utils/storage";

/** `page` is the color of all pages: the editor should not be dark on a light page. */
export const THEMES = [
  { value: "codedex-dark", name: "Dark", page: "dark" },
  { value: "codedex-monokai", name: "Monokai", page: "dark" },
  { value: "codedex-light", name: "Light", page: "light" },
];
export const FONT_SIZES = [12, 13, 14, 15, 16, 18, 20];
export const TAB_SIZES = [2, 4, 8];

const KEY = "codedex.editorSettings";
const DEFAULTS = { theme: "codedex-dark", fontSize: 14, tabSize: 4, wordWrap: false, scopeLines: true };

export type EditorSettings = typeof DEFAULTS;

/** Ignores saved values that are not offered (anymore). */
function read(): EditorSettings {
  const saved = (readSaved(KEY) ?? {}) as Partial<EditorSettings>;
  return {
    theme: THEMES.find(({ value }) => value === saved.theme)?.value ?? DEFAULTS.theme,
    fontSize: FONT_SIZES.find((size) => size === saved.fontSize) ?? DEFAULTS.fontSize,
    tabSize: TAB_SIZES.find((size) => size === saved.tabSize) ?? DEFAULTS.tabSize,
    wordWrap: saved.wordWrap === true,
    scopeLines: saved.scopeLines !== false,
  };
}

// Shared by the editor and the button in the top bar
let settings = read();
const listeners = new Set<() => void>();

const pageOf = ({ theme }: EditorSettings) => THEMES.find(({ value }) => value === theme)!.page;

function showTheme() {
  document.documentElement.dataset.theme = `codedex-${pageOf(settings)}`;
}
showTheme(); // before anything is drawn

function change(changes: Partial<EditorSettings>) {
  settings = { ...settings, ...changes };
  save(KEY, settings);
  showTheme();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export default function useEditorSettings() {
  return [useSyncExternalStore(subscribe, () => settings), change] as const;
}

export function usePageTheme() {
  const isDark = pageOf(useEditorSettings()[0]) === "dark";
  return { isDark, toggle: () => change({ theme: isDark ? "codedex-light" : "codedex-dark" }) };
}
