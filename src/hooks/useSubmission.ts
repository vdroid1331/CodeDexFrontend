import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

import { createSubmission, fetchSubmission, SubmissionResult } from "../api";
import { SOCKET_SERVICE_URL } from "../api/config";
import getGuestUserId from "../api/guestUser";

type Progress = {
  submissionId: string;
  stage: "compiling" | "running";
  test?: number;
  total?: number;
};

export type SubmissionState =
  | { phase: "idle" }
  | { phase: "judging"; text: string }
  | { phase: "done"; result: SubmissionResult }
  | { phase: "error"; message: string };

const POLL_INTERVAL_MS = 3000;

function describe({ stage, test, total }: Progress) {
  return stage === "compiling" ? "Compiling…" : `Running test ${test} of ${total}…`;
}

export default function useSubmission() {
  const [state, setState] = useState<SubmissionState>({ phase: "idle" });
  // The submission on screen. Events about any other one are ignored.
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  // Events can arrive before the response that tells us the submission's id
  const early = useRef<{ progress?: Progress; result?: SubmissionResult }>({});

  const finish = useCallback((result: SubmissionResult) => {
    activeIdRef.current = null;
    setActiveId(null);
    setState({ phase: "done", result });
  }, []);

  useEffect(() => {
    const socket = io(SOCKET_SERVICE_URL);
    // Also runs after a reconnect, when the socket has a new id
    socket.on("connect", () => socket.emit("setUserId", getGuestUserId()));

    socket.on("submissionProgress", (progress: Progress) => {
      if (progress.submissionId === activeIdRef.current) {
        setState({ phase: "judging", text: describe(progress) });
      } else {
        early.current.progress = progress;
      }
    });

    socket.on("submissionPayloadResponse", (result: SubmissionResult) => {
      if (result.submissionId === activeIdRef.current) {
        finish(result);
      } else {
        early.current.result = result;
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [finish]);

  // In case the socket is down, or drops while the submission is being judged
  useEffect(() => {
    if (!activeId) return;
    const timer = setInterval(async () => {
      try {
        const result = await fetchSubmission(activeId);
        if (result.status !== "PENDING" && activeIdRef.current === activeId) {
          finish(result);
        }
      } catch {
        // Try again on the next tick
      }
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [activeId, finish]);

  const submit = useCallback(
    async (problemId: string, language: string, code: string) => {
      early.current = {};
      setState({ phase: "judging", text: "Submitting…" });
      try {
        const { submissionId } = await createSubmission({
          userId: getGuestUserId(),
          problemId,
          language,
          code,
        });
        const { progress, result } = early.current;
        if (result?.submissionId === submissionId) {
          finish(result);
          return;
        }
        activeIdRef.current = submissionId;
        setActiveId(submissionId);
        setState({
          phase: "judging",
          text: progress?.submissionId === submissionId ? describe(progress) : "In queue…",
        });
      } catch (error) {
        setState({
          phase: "error",
          message: error instanceof Error ? error.message : "Something went wrong",
        });
      }
    },
    [finish]
  );

  return { state, submit };
}
