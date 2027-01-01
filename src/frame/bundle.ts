import type { WorkspaceFiles } from "codedex-shared/contracts";

/** One file of JavaScript, as a function that gets `exports`, `require` and `module`. */
export type Module = { path: string; code: string };
export type Bundle = { modules: Module[]; entries: string[]; html: string; css: string; title: string; usesReact: boolean };

/** Something that the user has to change, with the file where it is. */
class CodeError extends Error {}

const SCRIPT = /\.(js|jsx|ts|tsx|mjs)$/;
const ENDINGS = ["", ".js", ".jsx", ".ts", ".tsx", ".json", "/index.js", "/index.jsx", "/index.ts", "/index.tsx"];
/** What can be imported without a path. `window` has them, from compile.ts */
export const PACKAGES = ["react", "react-dom", "react-dom/client"];

const folderOf = (path: string) => path.split("/").slice(0, -1);
const toUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** Where "../a" leads, seen from a file. */
function resolve(from: string, name: string, files: WorkspaceFiles) {
  const parts = name.startsWith("/") ? [] : folderOf(from);
  for (const part of name.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== "." && part !== "") parts.push(part);
  }
  const path = parts.join("/");
  return ENDINGS.map((ending) => path + ending).find((path) => Object.hasOwn(files, path));
}

const lineOf = (text: string, index: number) => text.slice(0, index).split("\n").length;

/**
 * Follows the imports that start in index.html, like the tools on a computer do, and turns every file into what
 * browsers run. Nothing of the user runs here. Throws a CodeError if something is missing or can't be read.
 */
function follow(files: WorkspaceFiles, transform: (typeof import("sucrase"))["transform"]): Bundle {
  if (!Object.hasOwn(files, "index.html")) throw new CodeError('There has to be a file "index.html", where the page begins');
  // A document that isn't shown: its scripts don't run, and it loads nothing
  const page = new DOMParser().parseFromString(files["index.html"], "text/html");
  const css: string[] = [];
  const styled = new Set<string>();
  const modules = new Map<string, Module>();
  let usesReact = false;

  const addStyle = (path: string) => {
    if (styled.has(path)) return;
    styled.add(path);
    css.push(files[path]);
  };
  const addModule = (path: string) => {
    if (modules.has(path)) return;
    const text = files[path];
    if (path.endsWith(".svg")) return void modules.set(path, { path, code: `exports.__esModule = true; exports.default = ${JSON.stringify(toUrl(text))};` });
    if (path.endsWith(".json")) {
      try {
        JSON.parse(text);
      } catch (error) {
        throw new CodeError(`${path}: ${(error as Error).message}`);
      }
      return void modules.set(path, { path, code: `exports.__esModule = true; exports.default = ${text};` });
    }
    if (!SCRIPT.test(path)) throw new CodeError(`${path} can't be imported. Only JavaScript, TypeScript, CSS, JSON and SVG can`);

    const module = { path, code: "" };
    modules.set(path, module); // before its imports, since two files may need each other
    let code: string;
    try {
      const isTyped = /\.tsx?$/.test(path);
      const hasJsx = !path.endsWith(".ts");
      ({ code } = transform(text, { transforms: [...(hasJsx ? ["jsx" as const] : []), ...(isTyped ? ["typescript" as const] : []), "imports"], production: true }));
    } catch (error) {
      // "Error transforming …: Unexpected token (3:5)"
      throw new CodeError(`${path} can't be read: ${(error as Error).message.replace(/^Error (parsing|transforming) [^:]*: /, "")}`);
    }
    if (!usesReact && /\bReact\.createElement\b/.test(code)) usesReact = true;
    module.code = code.replace(/\brequire\((['"])([^'"\n]+)\1\)/g, (call, _quote, name: string, index: number) => {
      if (PACKAGES.includes(name)) {
        usesReact = true;
        return call;
      }
      const where = `${path}, line ${lineOf(code, index)}`;
      if (!/^\.{0,2}\//.test(name)) throw new CodeError(`${where}: there is no package "${name}" here, only React. Files of your own begin with "./"`);
      const found = resolve(path, name, files);
      if (!found) throw new CodeError(`${where}: there is no file "${name}"`);
      if (found.endsWith(".css")) {
        addStyle(found);
        return "({})";
      }
      addModule(found);
      return `require(${JSON.stringify(found)})`;
    });
  };

  const fromPage = (name: string) => {
    const found = resolve("index.html", name, files);
    if (!found) throw new CodeError(`index.html: there is no file "${name}"`);
    return found;
  };
  for (const link of page.querySelectorAll<HTMLLinkElement>("link[rel~=stylesheet]")) addStyle(fromPage(link.getAttribute("href") ?? ""));
  const entries = [...page.querySelectorAll("script")].map((script) => {
    const source = script.getAttribute("src");
    if (!source) throw new CodeError('index.html: put your JavaScript into a file, and load it with <script type="module" src="./…"></script>');
    return fromPage(source);
  });
  entries.forEach(addModule);
  for (const image of page.querySelectorAll("img")) {
    const source = image.getAttribute("src") ?? "";
    if (/\.svg$/.test(source) && !/^[a-z]+:/i.test(source)) image.setAttribute("src", toUrl(files[fromPage(source)]));
  }
  for (const element of page.querySelectorAll("script, link, meta, base")) element.remove();
  const ownStyles = [...page.head.querySelectorAll("style")].map(({ textContent }) => textContent ?? "");
  return { modules: [...modules.values()], entries, html: page.body.innerHTML.trim(), css: [...ownStyles, ...css].join("\n"), title: page.title, usesReact };
}

/** What is asked for by a test, and isn't imported anywhere yet, is left out: `load` then says so. */
export default async function bundle(files: WorkspaceFiles): Promise<Bundle | { error: string }> {
  const { transform } = await import("sucrase");
  try {
    return follow(files, transform);
  } catch (error) {
    if (error instanceof CodeError) return { error: error.message };
    throw error;
  }
}
