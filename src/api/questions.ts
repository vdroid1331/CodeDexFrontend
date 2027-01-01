// Answers to questions without code, and timed tests with them
import { type QueryClient, queryOptions } from "@tanstack/react-query";
import type { Answer, Assessment as AssessmentDetails, AssessmentSummary, Attempt, AttemptSummary, SaveAnswer, StartAssessment, TagCount } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { PROBLEM_SERVICE_URL, SUBMISSION_SERVICE_URL } from "./config";
import { send } from "./http";
import { forgetSubmissions, sameUser } from "./queries";
import { sendAsUser } from "./session";

const url = (path: string) => `${SUBMISSION_SERVICE_URL}/api/v1${path}`;

/** `day` is the one of the question, if it has one. The answer to an interview about system design ends it. */
export const sendAnswer = async (problemId: string, answer: Answer, { day, interviewId }: { day?: string; interviewId?: string } = {}): Promise<Attempt> => (await sendAsUser(url("/attempts"), { body: { problemId, answer, day, interviewId } })).data;
export const revealAnswer = async (attemptId: string): Promise<Attempt> => (await sendAsUser(url(`/attempts/${attemptId}/reveal`), { method: "POST" })).data;
export const saveChecklist = async (attemptId: string, ticked: number[]): Promise<Attempt> => (await sendAsUser(url(`/attempts/${attemptId}/checklist`), { method: "PUT", body: { ticked } })).data;

// Below "submissions", because they change the progress, too
export const attemptsQuery = (userId: string | undefined, problemId: string, page: number) =>
  queryOptions({
    queryKey: ["submissions", "attempts", userId, problemId, page],
    queryFn: async (): Promise<{ items: AttemptSummary[]; pagination: PageInfo }> => {
      const { data, pagination } = await sendAsUser(url(`/attempts?problemId=${problemId}&page=${page}&limit=10`));
      return { items: data, pagination };
    },
    placeholderData: sameUser(userId),
    enabled: userId !== undefined,
  });
export const attemptQuery = (userId: string | undefined, id: string) =>
  queryOptions({ queryKey: ["submissions", "attempt", userId, id], queryFn: async (): Promise<Attempt> => (await sendAsUser(url(`/attempts/${id}`))).data, enabled: userId !== undefined });

/** `ahead` is how many milliseconds the server's clock is ahead of the one here. */
export type Assessment = AssessmentDetails & { ahead: number };
const toAssessment = (details: AssessmentDetails): Assessment => ({ ...details, ahead: Date.parse(details.now) - Date.now() });

export const startAssessment = async (options: StartAssessment): Promise<Assessment> => toAssessment((await sendAsUser(url("/assessments"), { body: options })).data);
export const saveAnswer = (id: string, answer: SaveAnswer) => sendAsUser(url(`/assessments/${id}/answers`), { method: "PUT", body: answer });
export const endAssessment = async (id: string): Promise<Assessment> => toAssessment((await sendAsUser(url(`/assessments/${id}/end`), { method: "POST" })).data);

export const assessmentsQuery = (userId: string | undefined, page: number) =>
  queryOptions({
    queryKey: ["assessments", "list", userId, page],
    queryFn: async (): Promise<{ items: AssessmentSummary[]; pagination: PageInfo }> => {
      const { data, pagination } = await sendAsUser(url(`/assessments?page=${page}&limit=10`));
      return { items: data, pagination };
    },
    placeholderData: sameUser(userId),
    enabled: userId !== undefined,
  });
export const runningAssessmentQuery = (userId: string | undefined) =>
  queryOptions({ queryKey: ["assessments", "running", userId], queryFn: async (): Promise<{ runningId?: string }> => (await sendAsUser(url("/assessments/running"))).data, enabled: userId !== undefined });
export const assessmentKey = (userId: string | undefined, id: string) => ["assessments", "one", userId, id];
export const assessmentQuery = (userId: string | undefined, id: string) =>
  queryOptions({
    queryKey: assessmentKey(userId, id),
    queryFn: async () => toAssessment((await sendAsUser(url(`/assessments/${id}`))).data),
    enabled: userId !== undefined,
    // The answers on the page are newer than those that would be loaded
    staleTime: Infinity,
    refetchOnMount: "always",
    // When the time is over
    refetchInterval: ({ state: { data } }) => (data?.isRunning ? Math.max(Date.parse(data.endsAt) - Date.now() - data.ahead, 0) + 500 : false),
  });

/** What questions for tests are about. */
export const quizTagsQuery = queryOptions({
  queryKey: ["tags", "quiz"],
  queryFn: async (): Promise<TagCount[]> => (await send(`${PROBLEM_SERVICE_URL}/api/v1/problems/tags/counts?kind=choice`)).data,
  staleTime: 10 * 60 * 1000,
});

/** After one starts or ends. Its answers count for the progress, too. */
export const forgetAssessments = (client: QueryClient) => Promise.all([client.invalidateQueries({ queryKey: ["assessments"] }), client.invalidateQueries({ queryKey: ["interviews", "loops"] }), forgetSubmissions(client)]);
