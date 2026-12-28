import { type CreateRun, type RunResult, SOCKET_EVENTS } from "codedex-shared/contracts";
import type { Socket } from "socket.io-client";

import { createRun, fetchRun } from "../api";
import useLiveResult, { type LiveKind, type LiveState } from "./useLiveResult";

export type RunState = LiveState<RunResult>;

const RUN: LiveKind<CreateRun, RunResult> = {
  resultEvent: SOCKET_EVENTS.runResult,
  idOf: ({ runId }) => runId,
  isDone: ({ status }) => status !== "PENDING",
  create: createRun,
  fetch: fetchRun,
};

/** Tries code on the sample tests or on the user's own input. Nothing is saved. */
export default function useRun(socket: Socket | null) {
  return useLiveResult(socket, RUN);
}

export type Run = ReturnType<typeof useRun>;
