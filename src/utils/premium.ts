import type { CurrentUser } from "codedex-shared/contracts";

/** Bought, or as an admin. */
export const hasPremium = (user: CurrentUser | null | undefined) => user?.permissions.includes("premium:use") ?? false;
