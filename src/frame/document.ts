import type { PageFiles, WorkspaceFiles } from "codedex-shared/contracts";

import type { Ready } from "./compile";
import inside from "./inside.js?raw";

/** What is drawn or tested in a frame. */
export type Page = { library: "none" | "react"; files: PageFiles; setup: string };
/** Many files, which begin with index.html. */
export type AnyPage = Page | { workspace: WorkspaceFiles; setup: string };
type FrameOptions = Ready & {
  /** Marks the messages of this frame */
  token: string;
  /** The code of a test. Without it, users look at the page */
  test?: string;
};

/**
 * The frame has no address of its own, so it can't reach the site, its cookies or what is saved here. Together with
 * these rules, it can't load or send anything either.
 */
const RULES = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";
/** Scripts are needed, and forms have to be allowed for their submit event. Never add allow-same-origin. */
export const SANDBOX = "allow-scripts allow-forms";

/** A text can't end the element it is in. */
const inScript = (text: string) => text.replace(/<(?=\/script|!--)/gi, "\\x3C");
const inStyle = (text: string) => text.replace(/<(?=\/style)/gi, "\\3C ");

export function toDocument({ page: { library, files, setup }, token, code, libraries, modules, entries, test }: FrameOptions) {
  const config = { token, library, setup, code, modules, entries, test, isTest: test !== undefined };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${RULES}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Your page</title>
${libraries.map((text) => `<script>${inScript(text)}</script>`).join("\n")}
<script>{ const config = ${JSON.stringify(config).replace(/</g, "\\u003C")};
${inScript(inside)}
}</script>
<style>${inStyle(files.css ?? "")}</style>
</head>
<body>
${files.html ?? ""}
</body>
</html>`;
}
