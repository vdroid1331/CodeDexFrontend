export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

export type Options = { method?: string; body?: unknown; token?: string | null; credentials?: RequestCredentials };

/** Returns the whole answer. Throws an ApiError if the service refuses, and a TypeError if it can't be reached. */
export async function send(url: string, { method, body, token, credentials }: Options = {}) {
  const response = await fetch(url, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    credentials,
    headers: {
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(answer.message ?? "Something went wrong. Please try again.", response.status, answer.error);
  }
  return answer;
}
