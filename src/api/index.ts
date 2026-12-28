import type { CreateRun, CreateSubmission, Difficulty, Language, RunResult, SubmissionResult } from "codedex-shared/contracts";

import { PROBLEM_SERVICE_URL, SUBMISSION_SERVICE_URL } from "./config";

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

async function requestBody(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.message ?? "Something went wrong");
  }
  return body;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  return (await requestBody(url, options)).data;
}

export async function fetchProblems(query: ProblemQuery): Promise<ProblemPage> {
  const params = new URLSearchParams({ ...query, page: String(query.page), limit: "20" });
  const { data, pagination } = await requestBody(`${PROBLEM_SERVICE_URL}/api/v1/problems?${params}`);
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

function post<T>(url: string, body: unknown) {
  return request<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function createSubmission(submission: CreateSubmission) {
  return post<SubmissionResult>(`${SUBMISSION_SERVICE_URL}/api/v1/submissions`, submission);
}

export function createRun(run: CreateRun) {
  return post<RunResult>(`${SUBMISSION_SERVICE_URL}/api/v1/runs`, run);
}

export function fetchRun(runId: string) {
  return request<RunResult>(`${SUBMISSION_SERVICE_URL}/api/v1/runs/${runId}`);
}

export function fetchSubmission(submissionId: string) {
  return request<SubmissionResult>(
    `${SUBMISSION_SERVICE_URL}/api/v1/submissions/${submissionId}`
  );
}
