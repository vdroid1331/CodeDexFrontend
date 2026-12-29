import { keepPreviousData, type QueryClient, queryOptions } from "@tanstack/react-query";
import type { Billing, Order, PlanId } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { AUTH_SERVICE_URL } from "./config";
import { send } from "./http";
import { sendAsUser } from "./session";

const url = (path = "") => `${AUTH_SERVICE_URL}/api/v1/billing${path}`;

/** Returns the page of the payment provider. */
export const startCheckout = async (plan: PlanId): Promise<string> => (await sendAsUser(url("/checkout"), { body: { plan } })).data.url;

export const billingQuery = queryOptions({ queryKey: ["billing"], queryFn: async (): Promise<Billing> => (await send(url())).data });
export const ordersQuery = (userId: string | undefined, page: number) =>
  queryOptions({
    queryKey: ["orders", "list", userId, page],
    queryFn: async (): Promise<{ items: Order[]; pagination: PageInfo }> => {
      const { data, pagination } = await sendAsUser(url(`/orders?page=${page}&limit=10`));
      return { items: data, pagination };
    },
    placeholderData: keepPreviousData,
    enabled: userId !== undefined,
  });
export const orderQuery = (userId: string | undefined, id: string) =>
  queryOptions({
    queryKey: ["orders", "one", userId, id],
    queryFn: async (): Promise<Order> => (await sendAsUser(url(`/orders/${id}`))).data,
    enabled: userId !== undefined && id !== "",
    // The provider tells our server, which can take a moment
    refetchInterval: ({ state: { data } }) => (data?.status === "open" ? 1500 : false),
  });
export const forgetOrders = (client: QueryClient) => client.invalidateQueries({ queryKey: ["orders", "list"] });
