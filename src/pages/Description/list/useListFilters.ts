import { PROBLEM_PROGRESS } from "codedex-shared/contracts";
import { useState } from "react";

import { type ListFilters, PROBLEM_SORTS } from "../../../api";
import { useUser } from "../../../api/session";
import { DIFFICULTIES } from "../../../constants/Difficulties";

const KEY = "codedex.problemList";
export const NO_FILTERS: ListFilters = { search: "", difficulty: "", tag: "", progress: "", sort: "number" };

/** Ignores saved values that make no sense. */
function read(): ListFilters {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
    const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 100) : "");
    return {
      search: text(saved.search),
      difficulty: DIFFICULTIES.find(({ value }) => value === saved.difficulty)?.value ?? "",
      tag: text(saved.tag),
      progress: PROBLEM_PROGRESS.find((value) => value === saved.progress) ?? "",
      sort: PROBLEM_SORTS.find((value) => value === saved.sort) ?? "number",
    };
  } catch {
    return NO_FILTERS;
  }
}

/** The filters of the list next to a problem. They last as long as the browser tab, so that the next problem is one of the same list. */
export default function useListFilters() {
  const [filters, setFilters] = useState(read);
  const user = useUser();
  const change = (changes: Partial<ListFilters>) => {
    const next = { ...filters, ...changes };
    setFilters(next);
    try {
      sessionStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage can be blocked. The filters then only last for this problem.
    }
  };
  return [user ? filters : { ...filters, progress: "" }, change] as const; // guests have no progress
}
