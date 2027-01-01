const LANGUAGES: Record<string, string> = { html: "html", svg: "html", css: "css", js: "javascript", mjs: "javascript", jsx: "javascript", json: "javascript", ts: "typescript", tsx: "typescript" };

/** How the editor colors a file. */
export default function languageOf(path: string) {
  return LANGUAGES[path.split(".").pop() ?? ""] ?? "plaintext";
}
