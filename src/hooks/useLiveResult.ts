import { SOCKET_EVENTS, type SubmissionProgress } from "codedex-shared/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";

export type LiveState<Result> =
  | { phase: "idle" }
  | { phase: "judging"; text: string }
  | { phase: "done"; result: Result }
  | { phase: "error"; message: string };

/** A kind of code that the evaluator runs. Has to stay the same object between renders. */
export type LiveKind<Request, Result> = {
  resultEvent: string;
  idOf: (result: Result) => string;
  isDone: (result: Result) => boolean;
  create: (request: Request) => Promise<Result>;
  fetch: (id: string) => Promise<Result>;
};

const POLL_INTERVAL_MS = 3000;

function describe(progress: SubmissionProgress) {
  return progress.stage === "compiling"
    ? "Compiling…"
    : `Running test ${progress.test} of ${progress.total}…`;
}

/** Sends code to the evaluator, and follows it until the result is there. */
export default function useLiveResult<Request, Result>(socket: Socket | null, kind: LiveKind<Request, Result>) {
  const [state, setState] = useState<LiveState<Result>>({ phase: "idle" });
  // What is on screen. Events about anything else are ignored.
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  // Events can arrive before the response that tells us the id
  const early = useRef<{ progress?: SubmissionProgress; result?: Result }>({});

  const finish = useCallback((result: Result) => {
    activeIdRef.current = null;
    setActiveId(null);
    setState({ phase: "done", result });
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onProgress = (progress: SubmissionProgress) => {
      if (progress.submissionId === activeIdRef.current) {
        setState({ phase: "judging", text: describe(progress) });
      } else {
        early.current.progress = progress;
      }
    };
    const onResult = (result: Result) => {
      if (kind.idOf(result) === activeIdRef.current) {
        finish(result);
      } else {
        early.current.result = result;
      }
    };
    socket.on(SOCKET_EVENTS.progress, onProgress);
    socket.on(kind.resultEvent, onResult);
    return () => {
      socket.off(SOCKET_EVENTS.progress, onProgress);
      socket.off(kind.resultEvent, onResult);
    };
  }, [socket, kind, finish]);

  // In case the socket is down, or drops before the result is there
  useEffect(() => {
    if (!activeId) return;
    const timer = setInterval(async () => {
      try {
        const result = await kind.fetch(activeId);
        if (kind.isDone(result) && activeIdRef.current === activeId) {
          finish(result);
        }
      } catch {
        // Try again on the next tick
      }
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [activeId, kind, finish]);

  const start = useCallback(
    async (request: Request) => {
      early.current = {};
      setState({ phase: "judging", text: "Sending…" });
      try {
        const id = kind.idOf(await kind.create(request));
        const { progress, result } = early.current;
        if (result && kind.idOf(result) === id) {
          finish(result);
          return;
        }
        activeIdRef.current = id;
        setActiveId(id);
        setState({
          phase: "judging",
          text: progress?.submissionId === id ? describe(progress) : "In queue…",
        });
      } catch (error) {
        // fetch throws a TypeError when it can't reach the service
        const message = error instanceof Error && !(error instanceof TypeError) ? error.message : "Could not send your code. Please try again.";
        setState({ phase: "error", message });
      }
    },
    [kind, finish]
  );

  return { state, start };
}
