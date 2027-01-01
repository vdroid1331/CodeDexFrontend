import type { PageFiles } from "codedex-shared/contracts";

export type PageFile = keyof PageFiles;

/** The files that a page can have. `monaco` is what the editor calls the language. */
export const PAGE_FILES: { id: PageFile; name: string; monaco: string }[] = [
  { id: "html", name: "HTML", monaco: "html" },
  { id: "css", name: "CSS", monaco: "css" },
  { id: "js", name: "JavaScript", monaco: "javascript" },
];

/** With React, the JavaScript matters most. Otherwise, it uses what is in the HTML. */
export const filesOf = (files: PageFiles, library: "none" | "react") => {
  const found = PAGE_FILES.filter(({ id }) => files[id] !== undefined);
  return library === "react" ? found.reverse() : found;
};
