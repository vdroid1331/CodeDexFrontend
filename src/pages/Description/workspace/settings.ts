import { useState } from "react";

import { readSaved, save } from "../../../utils/storage";

/** `page` colors everything around the editor. */
export const THEMES = [
  { value: "codedex-dark", name: "Dark", page: "dark" },
  { value: "codedex-monokai", name: "Monokai", page: "dark" },
  { value: "codedex-light", name: "Light", page: "light" },
];
export const FONT_SIZES = [12, 13, 14, 15, 16, 18, 20];
export const TAB_SIZES = [2, 4, 8];

const KEY = "codedex.editorSettings";
const DEFAULTS = { theme: "codedex-dark", fontSize: 14, tabSize: 4, wordWrap: false };

export type EditorSettings = typeof DEFAULTS;

/** Ignores saved values that are not offered (anymore). */
function read(): EditorSettings {
  const saved = (readSaved(KEY) ?? {}) as Partial<EditorSettings>;
  return {
    theme: THEMES.find(({ value }) => value === saved.theme)?.value ?? DEFAULTS.theme,
    fontSize: FONT_SIZES.find((size) => size === saved.fontSize) ?? DEFAULTS.fontSize,
    tabSize: TAB_SIZES.find((size) => size === saved.tabSize) ?? DEFAULTS.tabSize,
    wordWrap: saved.wordWrap === true,
  };
}

export default function useEditorSettings() {
  const [settings, setSettings] = useState(read);
  const change = (changes: Partial<EditorSettings>) => {
    const next = { ...settings, ...changes };
    setSettings(next);
    save(KEY, next);
  };
  return [settings, change] as const;
}
