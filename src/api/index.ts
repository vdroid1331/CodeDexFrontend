import type {
  Acceptance,
  CreateRun,
  CreateSubmission,
  Difficulty,
  Language,
  ProblemKind,
  ProblemProgress,
  PublicUser,
  RunResult,
  ShownQuestion,
  SiteSettings,
  SolvedCounts,
  SubmissionDetails,
  SubmissionResult,
  SubmissionSummary,
  TagCount,
  UserActivity,
} from "codedex-shared/contracts";

import { AUTH_SERVICE_URL, PROBLEM_SERVICE_URL, SUBMISSION_SERVICE_URL } from "./config";
import { send } from "./http";
import { getAccessToken, sendAsUser } from "./session";

export type CodeStub = {
  language: Language;
  userSnippet?: string;
};

export type Problem = {
  _id: string;
  /** The one on LeetCode, or from 10001 for our own problems */
  number?: number;
  /** What users answer with. Without one, it is code */
  kind?: ProblemKind;
  /** For all kinds but code */
  question?: ShownQuestion;
  slug?: string; // older problems have none
  title: string;
  description: string;
  difficulty: Difficulty;
  /** Those of questions without code are only shown with the answer */
  editorial?: string;
  /** Of code: what a good design has. Nobody judges it */
  checklist?: string[];
  tags?: string[];
  /** That companies ask it. Which ones is part of premium */
  hasCompanies?: boolean;
  /** Only the sample tests: hidden ones are never sent */
  testCases?: { input: string; output: string }[];
  codeStubs: CodeStub[];
  /** It can still be read, but not submitted */
  isArchived?: boolean;
};

export type ProblemSummary = Pick<Problem, "_id" | "number" | "kind" | "slug" | "title" | "difficulty"> & {
  /** Only for users who are logged in */
  progress?: ProblemProgress;
};

export type PageInfo = { page: number; limit: number; total: number; totalPages: number };

export type ProblemPage = { problems: ProblemSummary[]; pagination: PageInfo };

/** Empty text means no filter. */
export type ProblemQuery = { page: number; search: string; difficulty: string; kind: string; tag: string; company: string; progress: string; bookmarked: string };

const request = async <T>(url: string): Promise<T> => (await send(url)).data;
export const requestAsUser = async <T>(url: string, body?: unknown): Promise<T> => (await sendAsUser(url, { body })).data;

/** The list is for everyone, also while nobody can log in. */
async function sendIfUser(path: string, params: Record<string, string> = {}) {
  const token = await getAccessToken().catch(() => null);
  return (token ? sendAsUser : send)(`${PROBLEM_SERVICE_URL}/api/v1/problems${path}?${new URLSearchParams(params)}`);
}

export async function fetchProblems(query: ProblemQuery): Promise<ProblemPage> {
  const { data, pagination } = await sendIfUser("", { ...query, page: String(query.page), limit: "20" });
  return { problems: data, pagination };
}

export const PROBLEM_SORTS = ["number", "-number", "title", "-title"] as const;

/** What the list next to a problem shows. Empty text means no filter. */
export type ListFilters = { search: string; difficulty: string; tag: string; progress: string; sort: (typeof PROBLEM_SORTS)[number] };

/** One page of that list: by its number, or the one where the problem with this id is. */
export async function fetchListPage(filters: ListFilters, page: number | { near: string }): Promise<ProblemPage> {
  const { data, pagination } = await sendIfUser("", { ...filters, limit: "50", ...(typeof page === "number" ? { page: String(page) } : page) });
  return { problems: data, pagination };
}

export type Neighbors = { previous: ProblemSummary | null; next: ProblemSummary | null };

export const fetchNeighbors = async (problemId: string, filters: ListFilters): Promise<Neighbors> => (await sendIfUser(`/${problemId}/neighbors`, filters)).data;

/** Any other problem of that list, if there is one. */
export const fetchRandomProblem = async (problemId: string, filters: ListFilters): Promise<ProblemSummary | undefined> =>
  (await sendIfUser("/random", { ...filters, exclude: problemId })).data.problem;

/** The titles of these problems, by their ids. Deleted ones are missing. */
export async function fetchTitles(ids: string[]): Promise<Record<string, ProblemSummary>> {
  if (ids.length === 0) return {};
  const problems = await request<ProblemSummary[]>(`${PROBLEM_SERVICE_URL}/api/v1/problems?ids=${ids.join()}&limit=100`);
  return Object.fromEntries(problems.map((problem) => [problem._id, problem]));
}

export function fetchTags() {
  return request<string[]>(`${PROBLEM_SERVICE_URL}/api/v1/problems/tags`);
}

/** Those with the most problems first. */
export const fetchTagCounts = () => request<TagCount[]>(`${PROBLEM_SERVICE_URL}/api/v1/problems/tags/counts`);

/** Those with the most problems first. */
export const fetchCompanies = () => request<{ name: string; count: number }[]>(`${PROBLEM_SERVICE_URL}/api/v1/problems/companies`);
/** Only with premium. */
export const fetchCompaniesOf = (problemId: string) => requestAsUser<string[]>(`${PROBLEM_SERVICE_URL}/api/v1/problems/${problemId}/companies`);

/** The options of a question are in another order for each user. */
export const fetchProblem = async (idOrSlug: string): Promise<Problem> => (await sendIfUser(`/${encodeURIComponent(idOrSlug)}`)).data;

/** Up to five, the most similar first. */
export async function fetchSimilar(problemId: string): Promise<ProblemSummary[]> {
  const token = await getAccessToken().catch(() => null);
  return (await (token ? sendAsUser : send)(`${PROBLEM_SERVICE_URL}/api/v1/problems/${problemId}/similar`)).data;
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
  return requestAsUser<SubmissionDetails>(
    `${SUBMISSION_SERVICE_URL}/api/v1/submissions/${submissionId}`
  );
}

export type SubmissionQuery = { page: number; limit: number; problemId?: string; status?: string; language?: string };

/** The user's own, newest first. */
export async function fetchSubmissions({
  page,
  limit,
  ...filter
}: SubmissionQuery): Promise<{ submissions: SubmissionSummary[]; pagination: PageInfo }> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  for (const [name, value] of Object.entries(filter)) if (value) params.set(name, value);
  const { data, pagination } = await sendAsUser(`${SUBMISSION_SERVICE_URL}/api/v1/submissions?${params}`);
  return { submissions: data, pagination };
}

/** What is turned on right now, and the announcement. */
export const fetchSettings = () => request<SiteSettings>(`${AUTH_SERVICE_URL}/api/v1/settings`);

export const fetchUser = (username: string) =>
  request<PublicUser>(`${AUTH_SERVICE_URL}/api/v1/users/by-name/${encodeURIComponent(username)}`);
/** The solved problems come in pages. */
export async function fetchActivity(userId: string, page: number): Promise<UserActivity & { pagination: PageInfo }> {
  const { data, pagination } = await send(`${SUBMISSION_SERVICE_URL}/api/v1/activity/${userId}?page=${page}&limit=10`);
  return { ...data, pagination };
}
/** How often the submissions of these problems were accepted. */
export const fetchAcceptance = (problemIds: string[]) => request<Acceptance>(`${SUBMISSION_SERVICE_URL}/api/v1/activity/acceptance?problemIds=${problemIds.join()}`);
export const fetchSolvedCounts = (userId: string) =>
  request<SolvedCounts>(`${PROBLEM_SERVICE_URL}/api/v1/problems/solved-counts/${userId}`);
