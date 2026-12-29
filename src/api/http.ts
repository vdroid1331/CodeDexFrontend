export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

/** A Blob is sent as it is, everything else as JSON. */
export type Options = { method?: string; body?: unknown; token?: string | null; credentials?: RequestCredentials; asFile?: boolean };

/** Returns the whole answer, or a Blob with `asFile`. Throws an ApiError if the service refuses, and a TypeError if it can't be reached. */
export async function send(url: string, { method, body, token, credentials, asFile }: Options = {}) {
  const response = await fetch(url, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    credentials,
    headers: {
      ...(body !== undefined && { "Content-Type": body instanceof Blob ? body.type : "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body === undefined || body instanceof Blob ? body : JSON.stringify(body),
  });
  if (asFile && response.ok) return response.blob();
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(answer.message ?? "Something went wrong. Please try again.", response.status, answer.error);
  }
  return answer;
}
