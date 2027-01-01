import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MAX_NOTE_LENGTH } from "codedex-shared/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";

import type { Problem } from "../../api";
import { saveBookmark, saveNote, saveTicked } from "../../api/practice";
import { myProblemQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Checklist from "../../components/Checklist";
import Icon from "../../components/Icon";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import errorMessage from "../../utils/errorMessage";
import { loginPath } from "../../utils/nextPath";
import withCode from "../../utils/withCode";
import SaveToList from "./SaveToList";

/** Ways to keep a problem, for users who are logged in. */
export function KeepButtons({ problemId }: { problemId: string }) {
  const user = useUser();
  const query = myProblemQuery(user?.id, problemId);
  const { data } = useQuery(query);
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const [isSaving, setIsSaving] = useState(false);
  if (!user) return null;

  const isBookmarked = data?.isBookmarked ?? false;
  const toggle = () =>
    run(async () => {
      await saveBookmark(problemId, !isBookmarked);
      queryClient.setQueryData(query.queryKey, (old) => old && { ...old, isBookmarked: !isBookmarked });
      queryClient.invalidateQueries({ queryKey: ["submissions", "problems"] });
    });
  return (
    <>
      <button className={`ws-chip ${isBookmarked ? "ws-easy" : ""}`} aria-pressed={isBookmarked} disabled={isBusy || !data} onClick={toggle}>
        <Icon name="bookmark" />
        {isBookmarked ? "Bookmarked" : "Bookmark"}
      </button>
      <button className="ws-chip" onClick={() => setIsSaving(true)}>
        <Icon name="list" />
        Add to a list
      </button>
      {error && (
        <span role="alert" className="ws-bad text-sm">
          {error}
        </span>
      )}
      {isSaving && <SaveToList problemId={problemId} onClose={() => setIsSaving(false)} />}
    </>
  );
}

/** What tests can't see about a solution, below the editorial. Guests see it without the boxes. */
export function DesignChecklist({ problem: { _id, checklist } }: { problem: Problem }) {
  const user = useUser();
  const query = myProblemQuery(user?.id, _id);
  const { data, error, refetch } = useQuery(query);
  const queryClient = useQueryClient();
  if (!checklist?.length || user === undefined) return null;
  if (error && !data) return <Failure error={error} onRetry={refetch} />;
  if (user && !data) return <Loading rows={3} />;
  const save = async (ticked: number[]) => {
    await saveTicked(_id, ticked);
    queryClient.setQueryData(query.queryKey, (old) => old && { ...old, ticked });
  };
  return (
    <div className="mt-8">
      {data ? (
        <Checklist title="Check your design" hint="Tests only see what your methods return. Read your code again, and tick what it has." points={checklist} ticked={data.ticked} onSave={save} />
      ) : (
        <section aria-label="Checklist" className="ws-statement">
          <h2>Check your design</h2>
          <p>Tests only see what your methods return. Read your code again: does it have this?</p>
          <ul>
            {checklist.map((point, i) => (
              <li key={i}>{withCode(point)}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** The user's note about a problem. */
export function Notes({ problemId }: { problemId: string }) {
  const user = useUser();
  const { pathname } = useLocation();
  // Always the latest, because it may have been changed on another device
  const { data, error, isFetchedAfterMount, refetch } = useQuery({ ...myProblemQuery(user?.id, problemId), refetchOnMount: "always" });
  if (user === null) {
    return (
      <p className="ws-muted">
        <Link className="link" to={loginPath(pathname)}>
          Log in
        </Link>{" "}
        to write notes.
      </p>
    );
  }
  if (error && !data) return <Failure error={error} onRetry={refetch} />;
  if (!data || !isFetchedAfterMount) return <Loading rows={3} />;
  return <NoteEditor problemId={problemId} saved={data.note} />;
}

const SAVE_DELAY_MS = 800;

/** Saves by itself, a moment after the last key and when it is closed. */
function NoteEditor({ problemId, saved }: { problemId: string; saved: string }) {
  const [text, setText] = useState(saved);
  const [state, setState] = useState<"saved" | "changed" | "failed">("saved");
  const [problem, setProblem] = useState("");
  const latest = useRef({ text: saved, sent: saved });
  const queryClient = useQueryClient();

  const flush = useCallback(async () => {
    const { text, sent } = latest.current;
    if (text === sent) return;
    latest.current.sent = text;
    try {
      await saveNote(problemId, text);
      if (latest.current.text === text) setState("saved");
      queryClient.invalidateQueries({ queryKey: ["mine", "notes"] });
    } catch (error) {
      latest.current.sent = sent;
      setProblem(errorMessage(error));
      setState("failed");
    }
  }, [problemId, queryClient]);

  useEffect(() => {
    const timer = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, flush]);
  useEffect(() => {
    // The page can close before the delay is over
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  return (
    <div className="flex h-full flex-col">
      <label className="flex flex-1 flex-col">
        <span className="ws-label">Only you can see this</span>
        <textarea
          className="ws-block ws-input min-h-60 flex-1 !font-sans"
          placeholder="What was the idea? What went wrong?"
          maxLength={MAX_NOTE_LENGTH}
          value={text}
          onChange={(e) => {
            latest.current.text = e.target.value;
            setText(e.target.value);
            setState("changed");
          }}
        />
      </label>
      <p className="mt-2 flex min-h-6 items-center gap-3 text-sm" role={state === "failed" ? "alert" : "status"}>
        {state === "failed" ? (
          <>
            <span className="ws-bad">Not saved: {problem}</span>
            <button className="btn btn-xs" onClick={flush}>
              Try again
            </button>
          </>
        ) : (
          <span className="ws-muted">{state === "changed" ? "Saving…" : text ? "Saved" : ""}</span>
        )}
      </p>
    </div>
  );
}
