import type { CreateRun, CreateSubmission, Difficulty, Language, RunResult, SubmissionResult } from "codedex-shared/contracts";

import { PROBLEM_SERVICE_URL, SUBMISSION_SERVICE_URL } from "./config";
import { send } from "./http";
import { sendAsUser } from "./session";

export type CodeStub = {
  language: Language;
  userSnippet?: string;
};

export type Problem = {
  _id: string;
  slug?: string; // older problems have none
  title: string;
  description: string;
  difficulty: Difficulty;
  editorial?: string;
  tags?: string[];
  /** Only the sample tests: hidden ones are never sent */
  testCases?: { input: string; output: string }[];
  codeStubs: CodeStub[];
};

export type ProblemSummary = Pick<Problem, "_id" | "slug" | "title" | "difficulty">;

export type ProblemPage = {
  problems: ProblemSummary[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

/** Empty text means no filter. */
export type ProblemQuery = { page: number; search: string; difficulty: string; tag: string };

const request = async <T>(url: string): Promise<T> => (await send(url)).data;
const requestAsUser = async <T>(url: string, body?: unknown): Promise<T> => (await sendAsUser(url, { body })).data;

export async function fetchProblems(query: ProblemQuery): Promise<ProblemPage> {
  const params = new URLSearchParams({ ...query, page: String(query.page), limit: "20" });
  const { data, pagination } = await send(`${PROBLEM_SERVICE_URL}/api/v1/problems?${params}`);
  return { problems: data, pagination };
}

export function fetchTags() {
  return request<string[]>(`${PROBLEM_SERVICE_URL}/api/v1/problems/tags`);
}

export function fetchProblem(idOrSlug: string) {
  return request<Problem>(
    `${PROBLEM_SERVICE_URL}/api/v1/problems/${encodeURIComponent(idOrSlug)}`
  );
}

export function createSubmission(submission: CreateSubmission) {
  return requestAsUser<SubmissionResult>(`${SUBMISSION_SERVICE_URL}/api/v1/submissions`, submission);
}

export function createRun(run: CreateRun) {
  return requestAsUser<RunResult>(`${SUBMISSION_SERVICE_URL}/api/v1/runs`, run);
}

export function fetchRun(runId: string) {
  return requestAsUser<RunResult>(`${SUBMISSION_SERVICE_URL}/api/v1/runs/${runId}`);
}

export function fetchSubmission(submissionId: string) {
  return requestAsUser<SubmissionResult>(
    `${SUBMISSION_SERVICE_URL}/api/v1/submissions/${submissionId}`
  );
}
