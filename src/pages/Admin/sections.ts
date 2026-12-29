import type { CurrentUser, Permission } from "codedex-shared/contracts";

export const can = (user: Pick<CurrentUser, "permissions"> | null | undefined, ...anyOf: Permission[]) =>
  anyOf.some((permission) => user?.permissions.includes(permission));

/** The parts of the panel, and who may open them: any of the permissions is enough. The services check it again. */
export const SECTIONS: { path: string; name: string; anyOf: Permission[] }[] = [
  { path: "dashboard", name: "Dashboard", anyOf: ["queue:manage"] },
  { path: "problems", name: "Problems", anyOf: ["problem:update:own", "problem:update:any"] },
  { path: "contests", name: "Contests", anyOf: ["contest:manage"] },
  { path: "submissions", name: "Submissions", anyOf: ["submission:read:any"] },
  { path: "reports", name: "Reports", anyOf: ["discussion:moderate"] },
  { path: "users", name: "Users", anyOf: ["user:suspend"] },
  { path: "judge", name: "Judge", anyOf: ["queue:manage"] },
  { path: "ai", name: "AI", anyOf: ["queue:manage"] },
  { path: "settings", name: "Settings", anyOf: ["settings:manage"] },
  { path: "audit", name: "Audit log", anyOf: ["audit:read"] },
];

export const sectionsOf = (user: CurrentUser | null | undefined) => SECTIONS.filter(({ anyOf }) => can(user, ...anyOf));

/** Also those who first have to turn on two-factor login, so that they learn about it. */
export const canOpenAdmin = (user: CurrentUser) => sectionsOf(user).length > 0 || user.needsTwoFactor;
