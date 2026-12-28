# CodeDex frontend

The React app of CodeDex: find a problem, write a solution in C++, Java or Python, and watch it being judged live. [codedex-infra](https://github.com/vdroid1331/codedex-infra) explains how to run it with the services it needs.

Built with React, TypeScript, Vite, Tailwind CSS and DaisyUI.

## Run it

You need Node.js 24, and the services running.

    npm install
    cp .env.example .env
    npm run dev

Then open http://localhost:5173. `.env` holds the addresses of the problem, submission and socket services.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Type check and production build |
| `npm run lint` | ESLint |

## Pages

| Address | What |
|---|---|
| `/problems` | All problems, with search and filters |
| `/problems/:slug` | One problem, with the editor |

The problem page has two views, and remembers which one you use:

- **Workspace** (default, `src/pages/Description/workspace`): Monaco editor, resizable panes, themes and results.
- **Classic view** (`ClassicDescription.tsx`): the first version, with the Ace editor.

Each view is loaded only when it is used, because the editors are large. Code is kept in the browser's local storage, per problem and language, and both views share it.

## Live results

`useSubmission` sends the code to the submission service, then listens for progress and the verdict over Socket.io. In case the socket drops, it also asks the submission service every 3 seconds. The event names and message formats come from [codedex-shared](https://github.com/vdroid1331/codedex-shared).
