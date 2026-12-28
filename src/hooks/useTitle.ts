import { useEffect } from "react";

/** The name of the tab. */
export default function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · CodeDex` : "CodeDex";
  }, [title]);
}
