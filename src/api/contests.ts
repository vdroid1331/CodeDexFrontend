// Contests, standings and ratings
import { keepPreviousData, type QueryClient, queryOptions } from "@tanstack/react-query";
import type { ContestDetails, ContestList, ContestSummary, RatingChange, RatingRow, Standings, UserRating } from "codedex-shared/contracts";

import type { PageInfo, Problem } from ".";
import { SUBMISSION_SERVICE_URL } from "./config";
import { send } from "./http";
import { getAccessToken, sendAsUser } from "./session";

type Page<T> = { items: T[]; pagination: PageInfo };
/** `ahead` is how many milliseconds the server's clock is ahead of the one here. */
export type Contest = ContestDetails & { ahead: number };
type UserId = string | null | undefined;

export const isVirtualRunning = ({ virtual, ahead }: Contest) => virtual !== undefined && Date.parse(virtual.endsAt) > Date.now() + ahead;

const url = (path: string) => `${SUBMISSION_SERVICE_URL}/api/v1${path}`;

/** With what only the user may see, if there is a user. */
async function read(path: string) {
  const token = await getAccessToken().catch(() => null);
  return (token ? sendAsUser : send)(url(path));
}
async function readPage<T>(path: string): Promise<Page<T>> {
  const { data, pagination } = await read(path);
  return { items: data, pagination };
}

const toContest = (details: ContestDetails): Contest => ({ ...details, ahead: Date.parse(details.now) - Date.now() });
const change = async (path: string, method: string): Promise<Contest> => toContest((await sendAsUser(url(path), { method })).data);

export const register = (id: string) => change(`/contests/${id}/registration`, "POST");
export const unregister = (id: string) => change(`/contests/${id}/registration`, "DELETE");
export const startVirtual = (id: string) => change(`/contests/${id}/virtual`, "POST");

const SECOND = 1000;

/** When the page looks different: at the start, at the end, once everything is judged. In between for announcements. */
function nextLook({ phase, startsAt, endsAt, virtual, ahead }: Contest) {
  if (phase === "finishing") return 3 * SECOND;
  const now = Date.now() + ahead;
  const next = Date.parse(phase === "upcoming" ? startsAt : phase === "running" ? endsAt : (virtual?.endsAt ?? ""));
  if (phase === "finished" && !(next > now)) return false;
  // A little later, and not everyone in the same moment
  return Math.min(Math.max(next - now, 0) + 200 + Math.random() * SECOND, 30 * SECOND);
}

// `userId` because everything shows what the user did: null for guests, undefined to wait
export const contestsQuery = (userId: UserId, list: ContestList, page: number) =>
  queryOptions({
    queryKey: ["contests", "list", userId, list, page],
    queryFn: () => readPage<ContestSummary>(`/contests?list=${list}&page=${page}&limit=10`),
    placeholderData: keepPreviousData,
    enabled: userId !== undefined,
  });
export const contestQuery = (userId: UserId, id: string) =>
  queryOptions({
    queryKey: ["contests", "one", userId, id],
    queryFn: async () => toContest((await read(`/contests/${id}`)).data),
    enabled: userId !== undefined && id !== "",
    refetchInterval: ({ state: { data } }) => (data ? nextLook(data) : false),
  });
export const contestProblemQuery = (userId: UserId, id: string, problemId: string) =>
  queryOptions({
    queryKey: ["contest-problem", userId, id, problemId],
    queryFn: async (): Promise<Problem> => (await sendAsUser(url(`/contests/${id}/problems/${problemId}`))).data,
    enabled: Boolean(userId) && id !== "",
    // Not again while someone is solving it
    staleTime: Infinity,
  });
/** `isLive` while there can be new results. */
export const standingsQuery = (userId: UserId, id: string, page: number, isVirtual: boolean, isLive: boolean) =>
  queryOptions({
    queryKey: ["contests", "standings", userId, id, isVirtual, page],
    queryFn: async (): Promise<Standings & { pagination: PageInfo }> => {
      const { data, pagination } = await read(`/contests/${id}/standings?page=${page}&limit=50${isVirtual ? "&virtual=true" : ""}`);
      return { ...data, pagination };
    },
    placeholderData: (previous, query) => (query?.queryKey[3] === id && query?.queryKey[4] === isVirtual ? previous : undefined),
    enabled: userId !== undefined,
    refetchInterval: isLive ? 10 * SECOND : false,
  });

export const ratingsQuery = (page: number) =>
  queryOptions({ queryKey: ["ratings", "all", page], queryFn: () => readPage<RatingRow>(`/ratings?page=${page}&limit=50`), placeholderData: keepPreviousData });
export const ratingQuery = (userId: string) =>
  queryOptions({ queryKey: ["ratings", "of", userId], queryFn: async (): Promise<UserRating> => (await send(url(`/ratings/${userId}`))).data });
export const ratingChangesQuery = (userId: string, page: number) =>
  queryOptions({
    queryKey: ["ratings", "changes", userId, page],
    queryFn: () => readPage<RatingChange>(`/ratings/${userId}/changes?page=${page}&limit=10`),
    placeholderData: keepPreviousData,
  });

/** After a verdict, and after the user joined or left. */
export const forgetContests = (client: QueryClient) => client.invalidateQueries({ queryKey: ["contests"] });
