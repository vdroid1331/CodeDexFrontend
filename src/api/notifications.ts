// What users are told about, and where
import { type QueryClient, queryOptions } from "@tanstack/react-query";
import type { Notification, NotificationSettings } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { AUTH_SERVICE_URL } from "./config";
import { sameUser } from "./queries";
import { sendAsUser } from "./session";

const url = (path = "") => `${AUTH_SERVICE_URL}/api/v1/notifications${path}`;
const KEY = "notifications";

export type NotificationQuery = { page: number; limit: number; unread: boolean };

export const notificationsQuery = (userId: string | undefined, { page, limit, unread }: NotificationQuery) =>
  queryOptions({
    queryKey: [KEY, "list", userId, page, limit, unread],
    queryFn: async (): Promise<{ items: Notification[]; pagination: PageInfo }> => {
      const { data, pagination } = await sendAsUser(url(`?page=${page}&limit=${limit}&unread=${unread}`));
      return { items: data, pagination };
    },
    placeholderData: sameUser(userId),
    enabled: userId !== undefined,
  });

export const unreadCountQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: [KEY, "count", userId],
    queryFn: async (): Promise<number> => (await sendAsUser(url("/unread-count"))).data.count,
    enabled: userId !== undefined,
    // New ones arrive over the socket. This is for when that can't be reached
    refetchInterval: 5 * 60 * 1000,
  });

export const notificationSettingsQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["notification-settings", userId],
    queryFn: async (): Promise<NotificationSettings> => (await sendAsUser(url("/settings"))).data,
    enabled: userId !== undefined,
  });

export const forgetNotifications = (client: QueryClient) => client.invalidateQueries({ queryKey: [KEY] });

export const markRead = (id: string) => sendAsUser(url(`/${id}/read`), { method: "PUT" });
export const markAllRead = () => sendAsUser(url("/read"), { method: "PUT" });
export const saveNotificationSettings = async (settings: NotificationSettings): Promise<NotificationSettings> =>
  (await sendAsUser(url("/settings"), { method: "PUT", body: settings })).data;
