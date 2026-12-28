import { PROBLEM_SERVICE_URL, SUBMISSION_SERVICE_URL } from "./config";

export type CodeStub = {
  language: string;
  userSnippet?: string;
};

export type Problem = {
  _id: string;
  slug?: string; // older problems have none
  title: string;
  description: string;
  difficulty: string;
  editorial?: string;
  codeStubs: CodeStub[];
};

export type ProblemSummary = Pick<Problem, "_id" | "slug" | "title" | "difficulty">;

export type ProblemPage = {
  problems: ProblemSummary[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

/** Empty text means no filter. */
export type ProblemQuery = { page: number; search: string; difficulty: string; tag: string };

export type SubmissionStatus = "PENDING" | "AC" | "WA" | "TLE" | "MLE" | "RE" | "CE" | "IE";

export type SubmissionResult = {
  submissionId: string;
  status: SubmissionStatus;
  passed?: number;
  total?: number;
  timeMs?: number;
  message?: string;
};

export type NewSubmission = {
  userId: string;
  problemId: string;
  language: string;
  code: string;
};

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

export function createSubmission(submission: NewSubmission) {
  return request<SubmissionResult>(`${SUBMISSION_SERVICE_URL}/api/v1/submissions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(submission),
  });
}

export function fetchSubmission(submissionId: string) {
  return request<SubmissionResult>(
    `${SUBMISSION_SERVICE_URL}/api/v1/submissions/${submissionId}`
  );
}
