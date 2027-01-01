// Posts, comments, votes, reports and warnings
import { keepPreviousData, type QueryClient, queryOptions } from "@tanstack/react-query";
import type { Comment, CommentSort, CreatePost, CreateReport, Language, Post, PostCompany, PostKind, PostSort, PostSummary, PostTopic, SavePost, VoteResult, VoteValue, Warning } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { change, read } from "./practice";
import { sendAsUser } from "./session";
import { PROBLEM_SERVICE_URL } from "./config";

type Page<T> = { items: T[]; pagination: PageInfo };
export type PostQuery = { page: number; limit?: number; sort?: PostSort; kind?: PostKind; topic?: PostTopic; company?: string; tag?: string; language?: Language; problemId?: string; project?: string; author?: string; search?: string };
/** What can be voted on, reported and hidden. */
export type Target = { type: "post" | "comment"; id: string };

async function readPage<T>(path: string, query: Record<string, string | number | undefined>): Promise<Page<T>> {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) if (value) params.set(name, String(value));
  const { data, pagination } = await read(`${path}?${params}`);
  return { items: data, pagination };
}

// `userId` because everything shows the user's votes: null for guests, undefined to wait
type UserId = string | null | undefined;

export const postsQuery = (userId: UserId, query: PostQuery) =>
  queryOptions({
    queryKey: ["discuss", "posts", userId, query],
    queryFn: () => readPage<PostSummary>("/posts", { limit: 20, ...query }),
    placeholderData: keepPreviousData,
    enabled: userId !== undefined,
  });
export const postQuery = (userId: UserId, id: string) =>
  queryOptions({ queryKey: ["discuss", "post", userId, id], queryFn: async (): Promise<Post> => (await read(`/posts/${encodeURIComponent(id)}`)).data, enabled: userId !== undefined });
/** What the comments right below a problem belong to. */
export const threadQuery = (userId: UserId, problemId: string) =>
  queryOptions({ queryKey: ["discuss", "thread", userId, problemId], queryFn: async (): Promise<Post> => (await read(`/posts/threads/${problemId}`)).data, enabled: userId !== undefined });
/** That posts are about, those with the most first. */
export const postCompaniesQuery = (topic: PostTopic | undefined, page: number, limit: number) =>
  queryOptions({ queryKey: ["discuss", "companies", topic, page, limit], queryFn: () => readPage<PostCompany>("/posts/companies", { topic, page, limit }), placeholderData: keepPreviousData });
export const commentsQuery = (userId: UserId, postId: string, sort: CommentSort, page: number) =>
  queryOptions({
    queryKey: ["discuss", "comments", userId, postId, sort, page],
    queryFn: () => readPage<Comment>(`/posts/${postId}/comments`, { sort, page, limit: 20 }),
    placeholderData: keepPreviousData,
    enabled: userId !== undefined,
  });
export const repliesQuery = (userId: UserId, commentId: string, page: number) =>
  queryOptions({
    queryKey: ["discuss", "replies", userId, commentId, page],
    queryFn: () => readPage<Comment>(`/comments/${commentId}/replies`, { page, limit: 10 }),
    placeholderData: keepPreviousData,
    enabled: userId !== undefined,
  });
export const warningsQuery = (userId: UserId) =>
  queryOptions({
    queryKey: ["warnings", "unseen", userId],
    queryFn: async (): Promise<Page<Warning>> => {
      const { data, pagination } = await sendAsUser(`${PROBLEM_SERVICE_URL}/api/v1/my-warnings?limit=1`);
      return { items: data, pagination };
    },
    enabled: Boolean(userId),
    staleTime: 60 * 1000,
  });

/** After any change to a post or comment. Projects know whether they are shown in a post. */
export const forgetDiscussions = (client: QueryClient) => Promise.all([client.invalidateQueries({ queryKey: ["discuss"] }), client.invalidateQueries({ queryKey: ["submissions", "learn"] })]);

export const createPost = (post: CreatePost): Promise<Post> => change("/posts", { body: post });
export const savePost = (id: string, post: SavePost): Promise<Post> => change(`/posts/${id}`, { method: "PUT", body: post });
export const createComment = (postId: string, comment: { body: string; parentId?: string }): Promise<Comment> => change(`/posts/${postId}/comments`, { body: comment });
export const saveComment = (id: string, body: string): Promise<Comment> => change(`/comments/${id}`, { method: "PUT", body: { body } });

const path = ({ type, id }: Target) => `/${type}s/${id}`;
export const remove = (target: Target) => change(path(target), { method: "DELETE" });
export const vote = (target: Target, value: VoteValue): Promise<VoteResult> => change(`${path(target)}/vote`, { method: "PUT", body: { value } });
export const report = (target: Target, body: CreateReport) => change(`${path(target)}/reports`, { body });
export const setHidden = (target: Target, isHidden: boolean) => change(`${path(target)}/hidden`, { method: "PUT", body: { isHidden } });
export const markWarningSeen = (id: string) => change(`/my-warnings/${id}/seen`, { method: "PUT" });
