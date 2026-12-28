import { useState } from "react";

/** An on/off setting that is remembered in this browser. */
export default function useSavedToggle(key: string, defaultValue: boolean) {
  const [isOn, setIsOn] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? defaultValue : saved === "true";
    } catch {
      return defaultValue;
    }
  });

  const save = (value: boolean) => {
    setIsOn(value);
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // Storage can be blocked. The setting then lasts until the page is closed.
    }
  };

  return [isOn, save] as const;
}
