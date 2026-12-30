import { useEffect } from "react";
import { useSearchParams } from "react-router";

import { readPage } from "../utils/page";

/** Filters and the page of a list, in the address. */
export default function useFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = readPage(searchParams);

  // The page links are at the bottom
  useEffect(() => {
    // Unless the address leads to a part of the page
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [page]);

  const get = (name: string) => (searchParams.get(name) ?? "").slice(0, 200);
  /** Only one of these, or nothing. */
  const oneOf = <T extends string>(name: string, values: readonly T[]) => values.find((value) => value === searchParams.get(name));
  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    next.delete("page"); // other filters, other pages
    setSearchParams(next);
  };
  return { page, get, oneOf, set };
}
