/** Where to go after logging in. Only pages of this app, so that a link can't lead to another site. */
export default function toNextPath(next: string | null): string {
  return next && /^\/(?![/\\])/.test(next) ? next : "/problems";
}

export const loginPath = (next: string) => `/login?next=${encodeURIComponent(next)}`;
