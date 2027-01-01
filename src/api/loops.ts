// Interview loops: the rounds come from the problem service, and the runs of a user from the submission service
import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { LoopAllowance, LoopDetails, LoopRun, LoopRunSummary, LoopSummary, StartLoop } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { PROBLEM_SERVICE_URL, SUBMISSION_SERVICE_URL } from "./config";
import { send } from "./http";
import { sendAsUser } from "./session";

const MINUTE = 60 * 1000;
const loops = (path = "") => `${PROBLEM_SERVICE_URL}/api/v1/loops${path}`;
const runs = (path = "") => `${SUBMISSION_SERVICE_URL}/api/v1/loop-runs${path}`;

export type LoopQuery = { page: number; role?: string; company?: string };

async function fetchLoops({ page, ...filter }: LoopQuery): Promise<{ loops: LoopSummary[]; pagination: PageInfo }> {
  const params = new URLSearchParams({ page: String(page), limit: "12" });
  for (const [name, value] of Object.entries(filter)) if (value) params.set(name, value);
  const { data, pagination } = await send(loops(`?${params}`));
  return { loops: data, pagination };
}

export const loopsQuery = (query: LoopQuery) => queryOptions({ queryKey: ["loops", query], queryFn: () => fetchLoops(query), placeholderData: keepPreviousData, staleTime: 10 * MINUTE });
export const loopCompaniesQuery = queryOptions({ queryKey: ["loops", "companies"], queryFn: async (): Promise<string[]> => (await send(loops("/companies"))).data, staleTime: 10 * MINUTE });
export const loopQuery = (slug: string) =>
  queryOptions({ queryKey: ["loops", "one", slug], queryFn: async (): Promise<LoopDetails> => (await send(loops(`/${encodeURIComponent(slug)}`))).data, staleTime: 10 * MINUTE });

// Below "interviews", because they change with them. Tests say so themselves
export const runsQuery = (userId: string | undefined, page: number) =>
  queryOptions({
    queryKey: ["interviews", "loops", userId, "list", page],
    queryFn: async (): Promise<{ runs: LoopRunSummary[]; pagination: PageInfo }> => {
      const { data, pagination } = await sendAsUser(runs(`?page=${page}&limit=5`));
      return { runs: data, pagination };
    },
    placeholderData: keepPreviousData,
    enabled: userId !== undefined,
  });
export const loopAllowanceQuery = (userId: string | undefined) =>
  queryOptions({ queryKey: ["interviews", "loops", userId, "allowance"], queryFn: async (): Promise<LoopAllowance> => (await sendAsUser(runs("/allowance"))).data, enabled: userId !== undefined });
export const runKey = (userId: string | undefined, id: string) => ["interviews", "loops", userId, "one", id];
export const runQuery = (userId: string | undefined, id: string) =>
  queryOptions({
    queryKey: runKey(userId, id),
    queryFn: async (): Promise<LoopRun> => (await sendAsUser(runs(`/${id}`))).data,
    enabled: userId !== undefined && id !== "",
    // A test can end on a page that is still open elsewhere
    refetchOnMount: "always",
    refetchInterval: ({ state: { data } }) => (data?.rounds.some(({ state }) => state === "running") ? 15_000 : false),
  });

export const startLoop = async (body: StartLoop): Promise<LoopRun> => (await sendAsUser(runs(), { body })).data;
export const endLoop = async (id: string): Promise<LoopRun> => (await sendAsUser(runs(`/${id}/end`), { method: "POST" })).data;
export const startRound = async (id: string, index: number): Promise<LoopRun> => (await sendAsUser(runs(`/${id}/rounds/${index}/start`), { method: "POST" })).data;
export const skipRound = async (id: string, index: number): Promise<LoopRun> => (await sendAsUser(runs(`/${id}/rounds/${index}/skip`), { method: "POST" })).data;
