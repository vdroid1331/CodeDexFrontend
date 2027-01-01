// The user's own stories for interviews. Nobody else ever gets to see them
import { type QueryClient, queryOptions } from "@tanstack/react-query";
import type { SaveStory, Story, StorySummary } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { SUBMISSION_SERVICE_URL } from "./config";
import { sameUser } from "./queries";
import { sendAsUser } from "./session";

const url = (path: string) => `${SUBMISSION_SERVICE_URL}/api/v1/stories${path}`;

export const createStory = async (story: SaveStory): Promise<Story> => (await sendAsUser(url(""), { body: story })).data;
export const saveStory = async (id: string, story: SaveStory): Promise<Story> => (await sendAsUser(url(`/${id}`), { method: "PUT", body: story })).data;
export const deleteStory = (id: string) => sendAsUser(url(`/${id}`), { method: "DELETE" });
export const fetchStory = async (id: string): Promise<Story> => (await sendAsUser(url(`/${id}`))).data;

/** All of them, or those for one question. The last one changed comes first. */
export const storiesQuery = (userId: string | undefined, { page, problemId, limit = 20 }: { page: number; problemId?: string; limit?: number }) =>
  queryOptions({
    queryKey: ["stories", "list", userId, problemId, page, limit],
    queryFn: async (): Promise<{ items: StorySummary[]; pagination: PageInfo }> => {
      const { data, pagination } = await sendAsUser(url(`?${new URLSearchParams({ page: String(page), limit: String(limit), ...(problemId && { problemId }) })}`));
      return { items: data, pagination };
    },
    placeholderData: sameUser(userId),
    enabled: userId !== undefined,
  });
export const storyQuery = (userId: string | undefined, id: string) => queryOptions({ queryKey: ["stories", "one", userId, id], queryFn: () => fetchStory(id), enabled: userId !== undefined });

export const forgetStories = (client: QueryClient) => client.invalidateQueries({ queryKey: ["stories"] });
