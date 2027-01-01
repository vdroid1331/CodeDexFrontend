import bundle, { type Module } from "./bundle";
import type { AnyPage, Page } from "./document";

/** What a frame gets. `page` is what was given, or what was made of many files. */
export type Ready = { page: Page; code: string; libraries: string[]; modules?: Module[]; entries?: string[] };
export type Compiled = Ready | { error: string };

// By path, since the packages do not offer these files by name
const loadReact = async () => {
  const [react, reactDom] = await Promise.all([import("../../node_modules/react/umd/react.production.min.js?raw"), import("../../node_modules/react-dom/umd/react-dom.production.min.js?raw")]);
  return [react.default, reactDom.default];
};

async function compileWorkspace({ workspace, setup }: Extract<AnyPage, { workspace: unknown }>): Promise<Compiled> {
  const made = await bundle(workspace);
  if ("error" in made) return made;
  const { modules, entries, html, css, usesReact } = made;
  return { page: { library: "none", files: { html, css }, setup }, code: "", libraries: usesReact ? await loadReact() : [], modules, entries };
}

/** Turns JSX and imports into what browsers run as a script. Only pages with React need that, so it is loaded then. */
export default async function compile(page: AnyPage): Promise<Compiled> {
  if ("workspace" in page) return compileWorkspace(page);
  const { js = "" } = page.files;
  if (page.library === "none") return { page, code: js, libraries: [] };
  const [{ transform }, libraries] = await Promise.all([import("sucrase"), loadReact()]);
  try {
    // In a function, so that names such as `exports` and `name` are free
    const { code } = transform(js, { transforms: ["jsx", "imports"], production: true });
    return { page, code: `(function (exports, require) {${code}\n})(window.exports, window.require);`, libraries };
  } catch (error) {
    // "Error transforming …: Unexpected token (3:5)"
    return { error: `Your code can't be read: ${(error as Error).message.replace(/^Error (parsing|transforming) [^:]*: /, "")}` };
  }
}
