import type { PageFiles } from "codedex-shared/contracts";
import { useState } from "react";

import { PAGE_FILES, type PageFile } from "../../constants/pageFiles";
import { readSaved, save } from "../../utils/storage";

/** Only files that the problem has now, since it may have changed. */
function merge(start: PageFiles, other: unknown): PageFiles {
  const files = (typeof other === "object" && other !== null ? other : {}) as Record<string, unknown>;
  return Object.fromEntries(
    PAGE_FILES.filter(({ id }) => start[id] !== undefined).map(({ id }) => {
      const text = files[id];
      return [id, typeof text === "string" ? text : start[id]];
    }),
  );
}

/** The files of a user, which are kept in this browser until they are sent, and after that. */
export default function usePageDraft(problemId: string, start: PageFiles) {
  const key = `codedex.page.${problemId}`;
  const [files, setFiles] = useState(() => merge(start, readSaved(key)));
  const put = (files: PageFiles | null) => {
    setFiles(merge(start, files));
    save(key, files);
  };
  return {
    files,
    isChanged: PAGE_FILES.some(({ id }) => files[id] !== start[id]),
    change: (file: PageFile, text: string) => put({ ...files, [file]: text }),
    put,
    reset: () => put(null),
  };
}
