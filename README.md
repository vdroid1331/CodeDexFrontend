# CodeDex frontend

The React app of CodeDex: find a problem, write a solution in C++, Java or Python, and watch it being judged live. [codedex-infra](https://github.com/vdroid1331/codedex-infra) explains how to run it with the services it needs.

Built with React, TypeScript, Vite, Tailwind CSS and DaisyUI.

## Run it

You need Node.js 24, and the services running.

    npm install
    cp .env.example .env
    npm run dev

Then open http://localhost:5173. `.env` holds the addresses of the problem, submission, socket and auth services.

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
| `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password` | Accounts |
| `/settings` | Two-factor login, password and the devices you are logged in on |

The problem page has two views, and remembers which one you use:

- **Workspace** (default, `src/pages/Description/workspace`): Monaco editor, resizable panes, themes and results.
- **Classic view** (`ClassicDescription.tsx`): the first version, with the Ace editor.

Each view is loaded only when it is used, because the editors are large. Code is kept in the browser's local storage, per problem and language, and both views share it.

**Run** tries the code on the sample tests, or on your own input if that is selected, and shows what it prints. **Submit** judges it on all tests. In the editor, the shortcuts are Cmd/Ctrl+' and Cmd/Ctrl+Enter.

## Login

`src/api/session.ts` knows who is logged in. The access token is only kept in memory. After a reload, the browser gets a new one with a cookie that scripts can't read. If a request is refused with a 401, it is tried once more with a new token.

Guests can read problems and write code. **Run** and **Submit** ask them to log in, and their code is still there afterwards.

## Live results

`useSubmission` and `useRun` send the code to the submission service, then listen for progress and the result over Socket.io. What they share is in `useLiveResult`. In case the socket drops, they also ask the submission service every 3 seconds. The event names and message formats come from [codedex-shared](https://github.com/vdroid1331/codedex-shared).
