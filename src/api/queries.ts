// What the pages load, and under which name it is kept. Everything that changes with a
// submission starts with "submissions", so that it can be loaded again.
import { infiniteQueryOptions, keepPreviousData, QueryClient, queryOptions } from "@tanstack/react-query";
import { isJudged } from "codedex-shared/contracts";

import {
  fetchAcceptance,
  fetchActivity,
  fetchCompanies,
  fetchCompaniesOf,
  fetchListPage,
  fetchNeighbors,
  fetchProblem,
  fetchProblems,
  fetchSettings,
  fetchSimilar,
  fetchSolvedCounts,
  fetchSubmission,
  fetchSubmissions,
  fetchTagCounts,
  fetchTags,
  fetchTitles,
  fetchUser,
  type ListFilters,
  type Problem,
  type ProblemQuery,
  type SubmissionQuery,
} from ".";
import { fetchSessions } from "./auth";
import { ApiError } from "./http";
import { fetchDaily, fetchList, fetchLists, fetchWholeList, fetchMyProblem, fetchNotes, fetchRanking, type ListQuery } from "./practice";
import { onOtherUser } from "./session";

const COINS_AFTER_MS = 2500;
const MINUTE = 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: MINUTE / 2,
      // If the service refuses, it does so again
      retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status < 500),
      retryDelay: 500,
    },
  },
});

/** The numbers of some questions are other ones for each user and day. */
const isPersonal = (problem?: Problem) => problem?.question !== undefined && "day" in problem.question;

onOtherUser(() => {
  queryClient.resetQueries({ queryKey: ["problem"], predicate: ({ state }) => isPersonal(state.data as Problem | undefined) });
});

export const forgetSubmissions = (client: QueryClient) => {
  // Coins for the daily problem come a moment later
  setTimeout(() => client.invalidateQueries({ queryKey: ["coins"] }), COINS_AFTER_MS);
  return client.invalidateQueries({ queryKey: ["submissions"] });
};

/** Keeps the last page while the next one loads, but never that of another user. Their id is third in the key. */
export const sameUser =
  (userId: string | undefined) =>
  <Data>(previous: Data | undefined, previousQuery?: { queryKey: readonly unknown[] }) =>
    previousQuery?.queryKey[2] === userId ? previous : undefined;

/** `userId` because the list shows the user's progress: null for guests, undefined to wait. */
export const problemsQuery = (userId: string | null | undefined, query: ProblemQuery) =>
  queryOptions({ queryKey: ["submissions", "problems", userId, query], queryFn: () => fetchProblems(query), placeholderData: keepPreviousData, enabled: userId !== undefined });

/** The same list in pages that are added above and below the first one. */
export const problemPagesQuery = (userId: string | null | undefined, filters: ListFilters, start: number | { near: string }) =>
  infiniteQueryOptions({
    queryKey: ["submissions", "problemPages", userId, filters, start],
    queryFn: ({ pageParam }) => fetchListPage(filters, pageParam),
    initialPageParam: start,
    getPreviousPageParam: ({ pagination: { page } }) => (page > 1 ? page - 1 : undefined),
    getNextPageParam: ({ pagination: { page, totalPages } }) => (page < totalPages ? page + 1 : undefined),
    enabled: userId !== undefined,
  });

export const neighborsQuery = (userId: string | null | undefined, problemId: string, filters: ListFilters) =>
  queryOptions({ queryKey: ["submissions", "neighbors", userId, problemId, filters], queryFn: () => fetchNeighbors(problemId, filters), enabled: userId !== undefined });

export const problemQuery = (idOrSlug: string) =>
  // Not again while someone is solving it
  queryOptions({ queryKey: ["problem", idOrSlug], queryFn: () => fetchProblem(idOrSlug), staleTime: Infinity });

// Below "submissions", because these show the user's progress
export const similarQuery = (userId: string | null | undefined, problemId: string) =>
  queryOptions({ queryKey: ["submissions", "similar", userId, problemId], queryFn: () => fetchSimilar(problemId), enabled: userId !== undefined });

export const settingsQuery = queryOptions({ queryKey: ["settings"], queryFn: fetchSettings, staleTime: MINUTE, refetchInterval: MINUTE });

export const tagsQuery = queryOptions({ queryKey: ["tags"], queryFn: fetchTags, staleTime: 10 * MINUTE });
export const tagCountsQuery = queryOptions({ queryKey: ["tags", "counts"], queryFn: fetchTagCounts, staleTime: 10 * MINUTE });

export const acceptanceQuery = (problemIds: string[]) => {
  const sorted = [...new Set(problemIds)].sort();
  return queryOptions({ queryKey: ["acceptance", sorted], queryFn: () => fetchAcceptance(sorted), staleTime: 5 * MINUTE, enabled: sorted.length > 0 });
};

export const companiesQuery = queryOptions({ queryKey: ["companies"], queryFn: fetchCompanies, staleTime: 10 * MINUTE });
export const companiesOfQuery = (problemId: string) =>
  queryOptions({ queryKey: ["companies", problemId], queryFn: () => fetchCompaniesOf(problemId), staleTime: 10 * MINUTE });

export const titlesQuery = (ids: string[]) => {
  const sorted = [...new Set(ids)].sort();
  return queryOptions({ queryKey: ["titles", sorted], queryFn: () => fetchTitles(sorted), staleTime: 10 * MINUTE });
};

export const submissionsQuery = (userId: string | undefined, query: SubmissionQuery) =>
  queryOptions({
    queryKey: ["submissions", "list", userId, query],
    queryFn: () => fetchSubmissions(query),
    placeholderData: sameUser(userId),
    enabled: userId !== undefined,
  });

export const submissionQuery = (userId: string | undefined, id: string) =>
  queryOptions({
    queryKey: ["submissions", "one", userId, id],
    queryFn: () => fetchSubmission(id),
    enabled: userId !== undefined,
    // Until there is a verdict
    refetchInterval: ({ state: { data } }) => (data && !isJudged(data.status) ? 1500 : false),
  });

export const userQuery = (username: string) => queryOptions({ queryKey: ["user", username.toLowerCase()], queryFn: () => fetchUser(username) });
export const activityQuery = (userId: string, page: number) =>
  queryOptions({ queryKey: ["submissions", "activity", userId, page], queryFn: () => fetchActivity(userId, page), placeholderData: sameUser(userId) });

export const sessionsQuery = (userId: string | undefined, page: number) =>
  queryOptions({ queryKey: ["sessions", "list", userId, page], queryFn: () => fetchSessions(page), placeholderData: sameUser(userId), enabled: userId !== undefined });
export const solvedCountsQuery = (userId: string) =>
  queryOptions({ queryKey: ["submissions", "counts", userId], queryFn: () => fetchSolvedCounts(userId) });

// With `userId` like problemsQuery, because these show the user's progress
export const dailyQuery = (userId: string | null | undefined) =>
  queryOptions({ queryKey: ["submissions", "daily", userId], queryFn: fetchDaily, enabled: userId !== undefined });
export const listsQuery = (userId: string | null | undefined, query: ListQuery) =>
  queryOptions({ queryKey: ["lists", "all", userId, query], queryFn: () => fetchLists(query), placeholderData: keepPreviousData, enabled: userId !== undefined });
/** Study plans, as many as a page can have, so that their groups are complete. */
export const plansQuery = (userId: string | null | undefined, page = 1) => listsQuery(userId, { kind: "curated", page, limit: 100 });
/** What companies asked lately. `search` is part of a title. */
export const recentPlansQuery = (userId: string | null | undefined, search = "") => listsQuery(userId, { kind: "recent", page: 1, limit: 10, search });
export const listQuery = (userId: string | null | undefined, id: string, page: number, limit: number) =>
  queryOptions({
    queryKey: ["submissions", "list-of-problems", userId, id, page, limit],
    queryFn: () => fetchList(id, page, limit),
    placeholderData: (previous) => (previous?.id === id ? previous : undefined),
    enabled: userId !== undefined,
  });
export const wholeListQuery = (userId: string | null | undefined, id: string) =>
  queryOptions({ queryKey: ["submissions", "list-of-problems", userId, id, "all"], queryFn: () => fetchWholeList(id), enabled: userId !== undefined });
/** After any change to a list. */
export const forgetLists = (client: QueryClient) =>
  Promise.all([client.invalidateQueries({ queryKey: ["lists"] }), client.invalidateQueries({ queryKey: ["submissions", "list-of-problems"] })]);

export const rankingQuery = (submissionId: string) =>
  queryOptions({ queryKey: ["ranking", submissionId], queryFn: () => fetchRanking(submissionId) });
export const myProblemQuery = (userId: string | undefined, problemId: string) =>
  queryOptions({ queryKey: ["mine", "problem", userId, problemId], queryFn: () => fetchMyProblem(problemId), enabled: userId !== undefined });
export const notesQuery = (userId: string | undefined, page: number) =>
  queryOptions({ queryKey: ["mine", "notes", userId, page], queryFn: () => fetchNotes(page), placeholderData: sameUser(userId), enabled: userId !== undefined });
