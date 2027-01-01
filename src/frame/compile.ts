import type { Page } from "./document";

export type Compiled = { code: string; libraries: string[] } | { error: string };

/** Turns JSX and imports into what browsers run as a script. Only pages with React need that, so it is loaded then. */
export default async function compile({ library, files: { js = "" } }: Page): Promise<Compiled> {
  if (library === "none") return { code: js, libraries: [] };
  // By path, since the packages do not offer these files by name
  const [{ transform }, react, reactDom] = await Promise.all([
    import("sucrase"),
    import("../../node_modules/react/umd/react.production.min.js?raw"),
    import("../../node_modules/react-dom/umd/react-dom.production.min.js?raw"),
  ]);
  try {
    // In a function, so that names such as `exports` and `name` are free
    const { code } = transform(js, { transforms: ["jsx", "imports"], production: true });
    return { code: `(function (exports, require) {${code}\n})(window.exports, window.require);`, libraries: [react.default, reactDom.default] };
  } catch (error) {
    // "Error transforming …: Unexpected token (3:5)"
    return { error: `Your code can't be read: ${(error as Error).message.replace(/^Error (parsing|transforming) [^:]*: /, "")}` };
  }
}
