import { type SavedWorkspace, type WorkspaceFiles, workspaceProblem } from "codedex-shared/contracts";
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "../../api/http";
import { deleteWorkspace, fetchWorkspace, saveWorkspace } from "../../api/learn";
import errorMessage from "../../utils/errorMessage";
import { readSaved, save } from "../../utils/storage";

/** After the last change */
const WAIT_MS = 1500;

/** "conflict": another tab or device has saved newer files. */
export type SaveState = "start" | "saved" | "changed" | "saving" | "failed" | "conflict";

const draftKey = (slug: string) => `codedex.workspace.${slug}`;
/** What a guest has built in this browser. */
function readDraft(slug: string): WorkspaceFiles | undefined {
  const draft = readSaved(draftKey(slug));
  const isFine = typeof draft === "object" && draft !== null && Object.values(draft).every((text) => typeof text === "string") && !workspaceProblem(draft as WorkspaceFiles);
  return isFine ? (draft as WorkspaceFiles) : undefined;
}

type Options = { slug: string; start: WorkspaceFiles; /** null for guests, whose files stay in this browser */ saved: SavedWorkspace | null };

/** The files of a project, which save themselves. */
export default function useWorkspace({ slug, start, saved }: Options) {
  const [first] = useState(() => saved?.files ?? readDraft(slug));
  const [files, setFiles] = useState(first ?? start);
  // What a guest has built goes along to the new account
  const [state, setState] = useState<SaveState>(saved && !saved.files && first ? "changed" : first ? "saved" : "start");
  const [error, setError] = useState("");
  // Goes up when all files are replaced, so that the editor forgets the old ones
  const [generation, setGeneration] = useState(0);
  const version = useRef(saved?.version ?? 0);
  const latest = useRef(files);
  const stateNow = useRef(state);
  const storing = useRef<Promise<void>>();
  const isGuest = saved === null;

  const show = (state: SaveState) => {
    stateNow.current = state;
    setState(state);
  };

  const storeNow = useCallback(async () => {
    if (stateNow.current !== "changed" && stateNow.current !== "failed") return;
    const sent = latest.current;
    const problem = workspaceProblem(sent);
    if (problem) {
      setError(problem);
      return show("failed");
    }
    show("saving");
    try {
      if (isGuest) save(draftKey(slug), sent);
      else {
        ({ version: version.current } = await saveWorkspace(slug, { files: sent, version: version.current }));
        save(draftKey(slug), null);
      }
      setError("");
      show(latest.current === sent ? "saved" : "changed");
    } catch (error) {
      setError(errorMessage(error));
      show(error instanceof ApiError && error.status === 409 ? "conflict" : "failed");
    }
  }, [slug, isGuest]);
  const store = useCallback(() => (storing.current = storeNow()), [storeNow]);
  /** Saves what isn't saved yet, and waits for it. False if that didn't work. */
  const flush = async () => {
    // What is typed while it saves comes after that
    while (stateNow.current === "saving" || stateNow.current === "changed") await (stateNow.current === "saving" ? storing.current : store());
    if (stateNow.current === "failed") await store();
    return stateNow.current === "saved" || stateNow.current === "start";
  };

  useEffect(() => {
    if (state !== "changed") return;
    const timer = setTimeout(store, WAIT_MS);
    return () => clearTimeout(timer);
  }, [state, files, store]);
  // When the page is left, in the app or with the browser
  useEffect(() => () => void store(), [store]);
  useEffect(() => {
    if (state !== "changed" && state !== "saving" && state !== "failed") return;
    const onLeave = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", onLeave);
    return () => removeEventListener("beforeunload", onLeave);
  }, [state]);

  const put = (next: WorkspaceFiles) => {
    latest.current = next;
    setFiles(next);
    // While it saves, or with a conflict, it waits for that
    if (stateNow.current !== "saving" && stateNow.current !== "conflict") show("changed");
  };
  const replace = (next: WorkspaceFiles, state: SaveState) => {
    latest.current = next;
    setFiles(next);
    setGeneration((generation) => generation + 1);
    setError("");
    show(state);
  };

  return {
    files,
    state,
    error,
    generation,
    put,
    flush,
    retry: store,
    takeNewer: async () => {
      const newer = await fetchWorkspace(slug);
      version.current = newer.version;
      replace(newer.files ?? start, newer.files ? "saved" : "start");
    },
    keepMine: async () => {
      ({ version: version.current } = await fetchWorkspace(slug));
      show("changed");
      await store();
    },
    reset: async () => {
      if (isGuest) save(draftKey(slug), null);
      else {
        show("saved"); // nothing old may be saved after this
        await deleteWorkspace(slug);
        version.current = 0;
      }
      replace(start, "start");
    },
  };
}
