import type { WorkspaceFiles } from "codedex-shared/contracts";

import toZip from "../../utils/zip";

/** What the project needs to run on a computer with "npm install" and "npm run dev". Files of the user stay as they are. */
export function withTools(files: WorkspaceFiles, name: string): WorkspaceFiles {
  const hasReact = Object.entries(files).some(([path, text]) => /\.[jt]sx$/.test(path) || /from\s+["']react["']/.test(text));
  const tools = {
    "package.json": `${JSON.stringify(
      {
        name,
        private: true,
        type: "module",
        scripts: { dev: "vite", build: "vite build" },
        ...(hasReact && { dependencies: { react: "^18.3.1", "react-dom": "^18.3.1" } }),
        devDependencies: { ...(hasReact && { "@vitejs/plugin-react": "^5.0.0" }), vite: "^7.0.0" },
      },
      null,
      2,
    )}\n`,
    ...(hasReact && { "vite.config.js": 'import react from "@vitejs/plugin-react";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [react()] });\n' }),
  };
  return { ...tools, ...files };
}

export default function download(files: WorkspaceFiles, name: string) {
  // In a folder of its own
  const all = Object.fromEntries(Object.entries(withTools(files, name)).map(([path, text]) => [`${name}/${path}`, text]));
  const url = URL.createObjectURL(toZip(all));
  const link = Object.assign(document.createElement("a"), { href: url, download: `${name}.zip` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
