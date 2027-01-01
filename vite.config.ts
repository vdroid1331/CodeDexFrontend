import { createReadStream, globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const DRAWING = 'node_modules/@excalidraw/excalidraw/dist/prod';

/** The drawing board looks for its fonts at an address of its own. Without them there, it would ask a server of somebody else. */
function drawingFonts(): Plugin {
  const fonts = globSync('fonts/**/*.woff2', { cwd: DRAWING });
  return {
    name: 'drawing-fonts',
    configureServer: ({ middlewares }) =>
      void middlewares.use('/excalidraw', ({ url = '' }, response, next) => {
        const font = fonts.find((font) => url === `/${font}`);
        if (!font) return next();
        response.setHeader('Content-Type', 'font/woff2');
        createReadStream(join(DRAWING, font)).pipe(response);
      }),
    generateBundle() {
      for (const font of fonts) this.emitFile({ type: 'asset', fileName: `excalidraw/${font}`, source: readFileSync(join(DRAWING, font)) });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), drawingFonts()],
  resolve: {
    // y-monaco still asks for the address that the editor had in older versions
    alias: { 'monaco-editor/esm/vs/editor/editor.api.js': 'monaco-editor/editor/editor.api.js' },
  },
});
