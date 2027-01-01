// Articles, roadmaps and projects
import { keepPreviousData, type QueryClient, queryOptions } from "@tanstack/react-query";
import type { ArticleDetails, ArticleSummary, ProjectDetails, ProjectLinks, ProjectSummary, RoadmapDetails, RoadmapSummary } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { change, read } from "./practice";

export type ArticleQuery = { page: number; topic?: string; search?: string };

async function fetchArticles({ page, ...filter }: ArticleQuery): Promise<{ articles: ArticleSummary[]; pagination: PageInfo }> {
  const params = new URLSearchParams({ page: String(page), limit: "20" });
  for (const [name, value] of Object.entries(filter)) if (value) params.set(name, value);
  const { data, pagination } = await read(`/articles?${params}`);
  return { articles: data, pagination };
}

async function fetchRoadmaps(page: number): Promise<{ roadmaps: RoadmapSummary[]; pagination: PageInfo }> {
  const { data, pagination } = await read(`/roadmaps?page=${page}&limit=30`);
  return { roadmaps: data, pagination };
}

export type ProjectQuery = { page: number; limit?: number; track?: string; level?: string };

async function fetchProjects({ page, limit = 12, ...filter }: ProjectQuery): Promise<{ projects: ProjectSummary[]; pagination: PageInfo }> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  for (const [name, value] of Object.entries(filter)) if (value) params.set(name, value);
  const { data, pagination } = await read(`/projects?${params}`);
  return { projects: data, pagination };
}

// Below "submissions", because these show how far the user is
export const articlesQuery = (userId: string | null | undefined, query: ArticleQuery) =>
  queryOptions({ queryKey: ["submissions", "learn", userId, "articles", query], queryFn: () => fetchArticles(query), placeholderData: keepPreviousData, enabled: userId !== undefined });
export const articleQuery = (userId: string | null | undefined, slug: string) =>
  queryOptions({ queryKey: ["submissions", "learn", userId, "article", slug], queryFn: async (): Promise<ArticleDetails> => (await read(`/articles/${encodeURIComponent(slug)}`)).data, enabled: userId !== undefined });
export const roadmapsQuery = (userId: string | null | undefined, page: number) =>
  queryOptions({ queryKey: ["submissions", "learn", userId, "roadmaps", page], queryFn: () => fetchRoadmaps(page), placeholderData: keepPreviousData, enabled: userId !== undefined });
export const roadmapQuery = (userId: string | null | undefined, slug: string) =>
  queryOptions({ queryKey: ["submissions", "learn", userId, "roadmap", slug], queryFn: async (): Promise<RoadmapDetails> => (await read(`/roadmaps/${encodeURIComponent(slug)}`)).data, enabled: userId !== undefined });
export const projectsQuery = (userId: string | null | undefined, query: ProjectQuery) =>
  queryOptions({ queryKey: ["submissions", "learn", userId, "projects", query], queryFn: () => fetchProjects(query), placeholderData: keepPreviousData, enabled: userId !== undefined });
export const projectQuery = (userId: string | null | undefined, slug: string) =>
  queryOptions({ queryKey: ["submissions", "learn", userId, "project", slug], queryFn: async (): Promise<ProjectDetails> => (await read(`/projects/${encodeURIComponent(slug)}`)).data, enabled: userId !== undefined });

const forgetLearned = (client: QueryClient) => client.invalidateQueries({ queryKey: ["submissions", "learn"] });

export async function saveRead(client: QueryClient, slug: string, isRead: boolean) {
  await change(`/articles/${slug}/read`, { method: "PUT", body: { isRead } });
  await forgetLearned(client);
}
export async function saveKnown(client: QueryClient, slug: string, step: string, isKnown: boolean) {
  await change(`/roadmaps/${slug}/steps/${step}/known`, { method: "PUT", body: { isKnown } });
  await forgetLearned(client);
}
export async function saveItem(client: QueryClient, slug: string, item: string, isChecked: boolean) {
  await change(`/projects/${slug}/items/${item}`, { method: "PUT", body: { isChecked } });
  await forgetLearned(client);
}
/** They are also in the post that shows the project. */
export async function saveLinks(client: QueryClient, slug: string, links: ProjectLinks) {
  await change(`/projects/${slug}/links`, { method: "PUT", body: links });
  await Promise.all([forgetLearned(client), client.invalidateQueries({ queryKey: ["discuss"] })]);
}
