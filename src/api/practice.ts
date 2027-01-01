// The daily problem, notes, bookmarks, lists and rankings
import type { DailyProblem, ListKind, MyProblem, NoteSummary, ProblemListDetails, ProblemListSummary, SaveList, SubmissionRanking } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { PROBLEM_SERVICE_URL, SUBMISSION_SERVICE_URL } from "./config";
import { type Options, send } from "./http";
import { getAccessToken, sendAsUser } from "./session";

const url = (path: string) => `${PROBLEM_SERVICE_URL}/api/v1${path}`;

/** With the user's progress, if there is a user. */
export async function read(path: string) {
  const token = await getAccessToken().catch(() => null);
  return (token ? sendAsUser : send)(url(path));
}
export const change = async (path: string, options: Options) => (await sendAsUser(url(path), options)).data;

export const fetchDaily = async (): Promise<DailyProblem> => (await read("/daily")).data;

export const fetchRanking = async (submissionId: string): Promise<SubmissionRanking> =>
  (await sendAsUser(`${SUBMISSION_SERVICE_URL}/api/v1/submissions/${submissionId}/ranking`)).data;

let savingNote: Promise<unknown> = Promise.resolve();

export async function fetchMyProblem(problemId: string): Promise<MyProblem> {
  await savingNote; // or we would get the old one
  return (await sendAsUser(url(`/my-problems/${problemId}`))).data;
}

/** One after the other, so that the last one stays. */
export function saveNote(problemId: string, note: string) {
  const result = savingNote.then(() => change(`/my-problems/${problemId}/note`, { method: "PUT", body: { note } }));
  savingNote = result.catch(() => {});
  return result;
}

export const saveTicked = (problemId: string, ticked: number[]) => change(`/my-problems/${problemId}/checklist`, { method: "PUT", body: { ticked } });
export const saveBookmark = (problemId: string, isBookmarked: boolean) => change(`/my-problems/${problemId}/bookmark`, { method: "PUT", body: { isBookmarked } });

export async function fetchNotes(page: number): Promise<{ notes: NoteSummary[]; pagination: PageInfo }> {
  const { data, pagination } = await sendAsUser(url(`/my-notes?page=${page}`));
  return { notes: data, pagination };
}

export type ListQuery = { kind: ListKind; page: number; limit?: number; search?: string; problemId?: string };

export async function fetchLists({ page, limit = 20, ...filter }: ListQuery): Promise<{ lists: ProblemListSummary[]; pagination: PageInfo }> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  for (const [name, value] of Object.entries(filter)) if (value) params.set(name, value);
  const { data, pagination } = await read(`/lists?${params}`);
  return { lists: data, pagination };
}

export async function fetchList(id: string, page: number, limit: number): Promise<ProblemListDetails & { pagination: PageInfo }> {
  const { data, pagination } = await read(`/lists/${encodeURIComponent(id)}?page=${page}&limit=${limit}`);
  return { ...data, pagination };
}

const MAX_PAGE_SIZE = 100;

/** All of its problems, for the editor. */
export async function fetchWholeList(id: string): Promise<ProblemListDetails> {
  const list = await fetchList(id, 1, MAX_PAGE_SIZE);
  const problems = [...list.problems];
  for (let page = 2; page <= list.pagination.totalPages; page++) {
    const next = await fetchList(id, page, MAX_PAGE_SIZE);
    // Pages of two versions don't fit together
    if (next.version !== list.version) return fetchWholeList(id);
    problems.push(...next.problems);
  }
  return { ...list, problems };
}

export const createList = (list: { title: string }): Promise<ProblemListSummary> => change("/lists", { body: list });
export const saveList = (id: string, list: SaveList) => change(`/lists/${id}`, { method: "PUT", body: list });
export const deleteList = (id: string) => change(`/lists/${id}`, { method: "DELETE" });
export const setInList = (id: string, problemId: string, isInList: boolean) => change(`/lists/${id}/problems/${problemId}`, { method: isInList ? "PUT" : "DELETE" });
export const setListCurated = (id: string, isCurated: boolean) => change(`/lists/${id}/curated`, { method: "PUT", body: { isCurated } });
export const setListHidden = (id: string, isHidden: boolean) => change(`/lists/${id}/hidden`, { method: "PUT", body: { isHidden } });
