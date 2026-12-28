import { type CreateSubmission, isJudged, SOCKET_EVENTS, type SubmissionResult } from "codedex-shared/contracts";
import type { Socket } from "socket.io-client";

import { createSubmission, fetchSubmission } from "../api";
import useLiveResult, { type LiveKind, type LiveState } from "./useLiveResult";

export type SubmissionState = LiveState<SubmissionResult>;

const SUBMISSION: LiveKind<CreateSubmission, SubmissionResult> = {
  resultEvent: SOCKET_EVENTS.result,
  idOf: ({ submissionId }) => submissionId,
  isDone: ({ status }) => isJudged(status),
  create: createSubmission,
  fetch: fetchSubmission,
};

/** Judges code on all tests, and saves the verdict. */
export default function useSubmission(socket: Socket | null) {
  return useLiveResult(socket, SUBMISSION);
}

export type Submission = ReturnType<typeof useSubmission>;
