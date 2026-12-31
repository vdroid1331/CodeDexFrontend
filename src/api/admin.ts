// What the admin panel loads and changes. The services check the permissions of every request.
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { toDay } from "codedex-shared/contracts";
import type {
  AdminContest,
  AdminContestSummary,
  AdminProblem,
  AdminProblemSummary,
  AdminStats,
  AdminSubmission,
  AdminTest,
  AdminUser,
  AdminUserDetails,
  AIUsage,
  AuditLogRow,
  CodeStub,
  DecideMatch,
  DecideReport,
  FailedJob,
  ImportQuestions,
  ImportResult,
  Language,
  ProblemContent,
  ProblemDraft,
  ProblemKind,
  ProblemStatus,
  ProblemVersion,
  ProblemVersionDetails,
  QueueInfo,
  Rejudge,
  RejudgeBatch,
  ReportCase,
  Role,
  SaveContest,
  Signature,
  SiteSettings,
  SolutionMatch,
  SolutionMatchDetails,
  TestCase,
  TestGenerator,
  WorkerInfo,
} from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { AI_SERVICE_URL, AUTH_SERVICE_URL, PROBLEM_SERVICE_URL, SUBMISSION_SERVICE_URL } from "./config";
import type { Options } from "./http";
import { sendAsUser, useUser } from "./session";

const PROBLEMS = `${PROBLEM_SERVICE_URL}/api/v1/admin/problems`;
const JUDGE = `${SUBMISSION_SERVICE_URL}/api/v1/admin`;
const AUTH = `${AUTH_SERVICE_URL}/api/v1/admin`;
const USERS = `${AUTH_SERVICE_URL}/api/v1/users`;

export type Page<T> = { items: T[]; pagination: PageInfo };
type Query = Record<string, string | number | undefined>;

const request = async <T>(url: string, options?: Options): Promise<T> => (await sendAsUser(url, options)).data;

/** Leaves out filters that are not set. */
function toParams(query: Query) {
  const set = Object.entries(query).filter(([, value]) => value !== undefined && value !== "");
  return new URLSearchParams(set.map(([name, value]) => [name, String(value)]));
}

/** Everything of the panel starts with "admin", with the user second, so that the next one never sees it. */
const useList = <T>(name: string, url: string, query: Query, isWorking?: (items: T[]) => boolean) => {
  const user = useUser();
  return useQuery({
    queryKey: ["admin", user?.id, name, url, query],
    queryFn: async (): Promise<Page<T>> => {
      const { data, pagination } = await sendAsUser(`${url}?${toParams(query)}`);
      return { items: data, pagination };
    },
    // Keeps the last page while the next one loads, but not that of another list or user
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === user?.id && previousQuery?.queryKey[3] === url ? previous : undefined),
    // Until everything in the list is finished
    refetchInterval: ({ state: { data } }) => (data && isWorking?.(data.items) ? 3000 : false),
  });
};

/** Reads one thing. */
const useOne = <T>(name: string, url: string, options: { every?: number; enabled?: boolean; staleTime?: number } = {}) => {
  const user = useUser();
  return useQuery(
    queryOptions({
      queryKey: ["admin", user?.id, name, url],
      queryFn: () => request<T>(url),
      refetchInterval: options.every,
      enabled: options.enabled,
      staleTime: options.staleTime,
    })
  );
};

// Problems
export const useAdminProblems = (query: Query) => useList<AdminProblemSummary>("problems", PROBLEMS, { ...query, limit: 20 });
export const problemKey = (userId: string | undefined, id: string) => ["admin", userId, "problem", id];

const isValidating = (problem: AdminProblem | undefined) =>
  problem?.validation?.results.some(({ verdict }) => !verdict) && Date.now() - new Date(problem.validation.startedAt).getTime() < 10 * 60 * 1000;

export function useAdminProblem(id: string) {
  const user = useUser();
  return useQuery({
    queryKey: problemKey(user?.id, id),
    queryFn: () => request<AdminProblem>(`${PROBLEMS}/${id}`),
    refetchInterval: ({ state: { data } }) => (isValidating(data) ? 1500 : false),
  });
}
export const useProblemTests = (id: string, version: number, page: number) => useList<AdminTest>("tests", `${PROBLEMS}/${id}/tests`, { page, limit: 20, version });
export const useProblemVersions = (id: string, version: number, page: number) =>
  useList<ProblemVersion>("versions", `${PROBLEMS}/${id}/versions`, { page, limit: 20, version });
/** Versions never change. */
export const useProblemVersion = (id: string, version: number) => useOne<ProblemVersionDetails>("version", `${PROBLEMS}/${id}/versions/${version}`, { staleTime: Infinity });

/** Each of these answers with the problem as it is afterwards. */
export const createProblem = (title: string, { kind, draft }: { kind?: ProblemKind; draft?: ProblemDraft }) => request<AdminProblem>(PROBLEMS, { body: { title, kind, draft } });
export const importQuestions = (body: ImportQuestions) => request<ImportResult>(`${PROBLEMS}/import-questions`, { body });
/** The code around the solution, and what users start with, in every language. Saves nothing. */
export const generateCode = (signature: Signature) => request<CodeStub[]>(`${PROBLEMS}/driver-code`, { body: { signature } });
export const saveProblem = (id: string, baseVersion: number, content: ProblemContent) =>
  request<AdminProblem>(`${PROBLEMS}/${id}`, { method: "PUT", body: { baseVersion, content } });
export const changeProblemStatus = (id: string, baseVersion: number, status: ProblemStatus) =>
  request<AdminProblem>(`${PROBLEMS}/${id}/status`, { method: "PUT", body: { baseVersion, status } });
export const checkProblem = (id: string, baseVersion: number) => request<AdminProblem>(`${PROBLEMS}/${id}/check`, { body: { baseVersion } });
export const generateOutputs = (id: string, baseVersion: number, language: Language) =>
  request<AdminProblem>(`${PROBLEMS}/${id}/outputs`, { body: { baseVersion, language } });
/** Runs the code that makes inputs, and then the reference solution on them. */
export const generateTests = (id: string, baseVersion: number, language: Language, generators: (TestGenerator & { isSample: boolean })[]) =>
  request<AdminProblem>(`${PROBLEMS}/${id}/tests/generate`, { body: { baseVersion, language, generators } });
export const restoreVersion = (id: string, baseVersion: number, version: number) =>
  request<AdminProblem>(`${PROBLEMS}/${id}/restore`, { body: { baseVersion, version } });

export const fetchTest = (id: string, index: number) => request<TestCase>(`${PROBLEMS}/${id}/tests/${index}`);
/** Without an index, adds a test. */
export const saveTest = (id: string, baseVersion: number, index: number | undefined, test: TestCase) =>
  request<AdminProblem>(`${PROBLEMS}/${id}/tests${index === undefined ? "" : `/${index}`}`, { method: index === undefined ? "POST" : "PUT", body: { baseVersion, test } });
export const deleteTest = (id: string, baseVersion: number, index: number) =>
  request<AdminProblem>(`${PROBLEMS}/${id}/tests/${index}?baseVersion=${baseVersion}`, { method: "DELETE" });
export const moveTest = (id: string, baseVersion: number, index: number, to: number) =>
  request<AdminProblem>(`${PROBLEMS}/${id}/tests/${index}/position`, { method: "PUT", body: { baseVersion, to } });
export const importTests = (id: string, baseVersion: number, zip: File, mode: "replace" | "append") =>
  request<AdminProblem>(`${PROBLEMS}/${id}/tests/import?baseVersion=${baseVersion}&mode=${mode}`, {
    method: "POST",
    body: new Blob([zip], { type: "application/zip" }), // browsers don't agree on the type of a ZIP file
  });

// Contests
const CONTESTS = `${JUDGE}/contests`;
export const useAdminContests = (page: number) => useList<AdminContestSummary>("contests", CONTESTS, { page, limit: 20 });
export function useAdminContest(id: string) {
  const user = useUser();
  return useQuery({
    queryKey: contestKey(user?.id, id),
    queryFn: () => request<AdminContest>(`${CONTESTS}/${id}`),
    // While something happens in the background
    refetchInterval: ({ state: { data } }) => {
      if (!data?.isPublished || data.phase === "upcoming") return false;
      if (data.phase === "running") return 15000;
      return data.isCompared && data.ratings !== "running" ? false : 2000;
    },
  });
}
export const contestKey = (userId: string | undefined, id: string) => ["admin", userId, "contest", id];

/** Each of these answers with the contest as it is afterwards. */
export const createContest = (title: string) => request<AdminContest>(CONTESTS, { body: { title } });
export const saveContest = (id: string, body: SaveContest) => request<AdminContest>(`${CONTESTS}/${id}`, { method: "PUT", body });
export const publishContest = (id: string, baseVersion: number, isPublished: boolean) =>
  request<AdminContest>(`${CONTESTS}/${id}/published`, { method: "PUT", body: { baseVersion, isPublished } });
export const announce = (id: string, text: string) => request<AdminContest>(`${CONTESTS}/${id}/announcements`, { body: { text } });
export const startRatings = (id: string) => request<AdminContest>(`${CONTESTS}/${id}/ratings`, { method: "POST" });

export const deleteContest = (id: string) => request(`${CONTESTS}/${id}`, { method: "DELETE" });
export const useMatches = (id: string, status: string | undefined, page: number) => useList<SolutionMatch>("matches", `${CONTESTS}/${id}/matches`, { status, page, limit: 20 });
export const useMatch = (id: string, matchId: string) => useOne<SolutionMatchDetails>("match", `${CONTESTS}/${id}/matches/${matchId}`);
export const decideMatch = (id: string, matchId: string, body: DecideMatch) => request<SolutionMatchDetails>(`${CONTESTS}/${id}/matches/${matchId}`, { method: "PUT", body });

/** Problems that a contest can have. */
export const searchForContest = async (search: string) => {
  const found = await Promise.all(["reserved", "published"].map((status) => request<AdminProblemSummary[]>(`${PROBLEMS}?${toParams({ search, status, kind: "code", limit: 10 })}`)));
  return found.flat();
};

// Submissions
export const useAdminSubmissions = (query: Query) =>
  useList<AdminSubmission>("submissions", `${JUDGE}/submissions`, { ...query, limit: 20 }, (items) => items.some(({ isRejudging }) => isRejudging));
export const useRejudges = (query: Query) =>
  useList<RejudgeBatch>("rejudges", `${JUDGE}/rejudges`, { ...query, limit: 20 }, (items) => items.some(({ done, total }) => done < total));
export const useRejudgeCount = (query: Omit<Rejudge, "expected">, enabled: boolean) =>
  useOne<{ count: number }>("rejudge-count", `${JUDGE}/rejudges/count?${toParams(query)}`, { enabled, staleTime: 0 });
export const rejudgeOne = (submissionId: string) => request<RejudgeBatch>(`${JUDGE}/submissions/${submissionId}/rejudge`, { method: "POST" });
export const rejudgeMany = (body: Rejudge) => request<RejudgeBatch>(`${JUDGE}/rejudges`, { body });

// Reports
const REPORTS = `${PROBLEM_SERVICE_URL}/api/v1/admin/reports`;
export const useReports = (query: Query) => useList<ReportCase>("reports", REPORTS, { ...query, limit: 10 });
export const decideReport = (id: string, body: DecideReport) => request<ReportCase>(`${REPORTS}/${id}`, { method: "PUT", body });

// The judge
export const useStats = () => useOne<AdminStats>("stats", `${JUDGE}/stats`, { every: 15000 });
export const useQueues = () => useOne<{ queues: QueueInfo[]; workers: WorkerInfo[] }>("queues", `${JUDGE}/queues`, { every: 3000 });
export const useAIUsage = () => useOne<AIUsage>("ai", `${AI_SERVICE_URL}/api/v1/admin/ai`, { every: 15000 });
export const useFailedJobs = (queue: string, page: number) => useList<FailedJob>("failed", `${JUDGE}/queues/${queue}/failed`, { page, limit: 10 });
export const pauseQueue = (queue: string, paused: boolean) => request(`${JUDGE}/queues/${queue}/${paused ? "pause" : "resume"}`, { method: "POST" });
export const retryJob = (queue: string, jobId: string) => request(`${JUDGE}/queues/${queue}/jobs/${encodeURIComponent(jobId)}/retry`, { method: "POST" });
export const retryAllJobs = (queue: string) => request<{ total: number }>(`${JUDGE}/queues/${queue}/retry`, { method: "POST" });

// Users
export const useAdminUsers = (query: Query) => useList<AdminUser>("users", `${AUTH}/users`, { ...query, limit: 20 });
export const useAdminUser = (id: string) => useOne<AdminUserDetails>("user", `${AUTH}/users/${id}`);
export const searchUsers = (search: string) => request<AdminUser[]>(`${AUTH}/users?${toParams({ search, limit: 10 })}`);
export const setRoles = (id: string, roles: Role[]) => request(`${USERS}/${id}/roles`, { method: "PUT", body: { roles } });
export const setStatus = (id: string, body: { status: "active" | "suspended"; reason?: string; until?: string }) => request(`${USERS}/${id}/status`, { method: "PUT", body });
export const endSessionsOf = (id: string) => request(`${USERS}/${id}/sessions`, { method: "DELETE" });

/** Names for ids, for those who may see users. */
export function useNames(ids: string[]): (id: string) => string {
  const user = useUser();
  const known = [...new Set(ids)].filter((id) => /^[0-9a-f]{24}$/.test(id)).sort();
  const { data } = useQuery({
    queryKey: ["admin", user?.id, "names", known],
    queryFn: async () => new Map((await request<AdminUser[]>(`${AUTH}/users?ids=${known.join()}&limit=100`)).map(({ id, username }) => [id, username])),
    enabled: known.length > 0 && user?.permissions.includes("user:suspend"),
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });
  return (id) => (id === user?.id ? user.username : id === "import" ? "a script" : data?.get(id) ?? `user ${id.slice(-6)}`);
}

// Settings and the audit log
export const saveSettings = (settings: Omit<SiteSettings, "languages">) => request<SiteSettings>(`${AUTH}/settings`, { method: "PUT", body: settings });
export const saveLanguages = (languages: Language[]) => request<SiteSettings>(`${AUTH}/languages`, { method: "PUT", body: { languages } });
export const useAuditLog = (query: Query) => useList<AuditLogRow>("audit", `${AUTH}/audit-logs`, { ...query, limit: 30 });

export async function downloadAuditLog(query: Query) {
  const file: Blob = await sendAsUser(`${AUTH}/audit-logs/export?${toParams(query)}`, { asFile: true });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `audit-log-${toDay()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
