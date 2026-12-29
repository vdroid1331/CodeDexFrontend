# CodeDex frontend

The React app of CodeDex: find a problem, write a solution in C, C++, Go, Java, Python, JavaScript or TypeScript, and watch it being judged live. [codedex-infra](https://github.com/vdroid1331/codedex-infra) explains how to run it with the services it needs.

Built with React, TypeScript, Vite, TanStack Query, Tailwind CSS and DaisyUI.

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
| `npm run test:e2e` | Tests in the installed Chrome. They need the whole system: `E2E_URL` and `E2E_MAIL_URL` say where, if not at http://localhost:8080 and http://localhost:8025. The admin and contest tests use Docker Compose to make an admin and to move a contest in time, in `../codedex-infra`, or in `E2E_INFRA` |

## Pages

| Address | What |
|---|---|
| `/` | What CodeDex is for guests, and a dashboard for users |
| `/problems` | All problems, with search, filters and what you solved |
| `/problems/:slug` | One problem, with the editor |
| `/contests`, `/contests/:id` | Contests, with their problems, standings and announcements |
| `/contests/:id/problems/:problemId` | A problem in a contest, with the time that is left |
| `/ratings` | The best users in contests |
| `/lists`, `/lists/:id`, `/lists/:id/edit` | Problem lists and study plans: recommended, from others and your own |
| `/notes` | Your notes about problems |
| `/discuss`, `/discuss/:id`, `/discuss/new`, `/discuss/:id/edit` | Posts in general, questions and solutions, with votes, comments and replies |
| `/submissions` | Everything you submitted, in pages, by verdict and language |
| `/submissions/:id` | One submission: status, verdict, code, and how fast it is compared with others |
| `/u/:username` | What a user solved, in pages, a year of activity, the contest rating, streaks and badges. Everyone can see it |
| `/notifications` | What happened, in pages. The bell shows the latest on every page |
| `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password` | Accounts |
| `/settings` | Two-factor login, password, what you are told about, and the devices you are logged in on |
| `/admin` | The admin panel, for problem setters, moderators and admins |

The problem page has two views, and remembers which one you use:

- **Workspace** (default, `src/pages/Description/workspace`): Monaco editor, resizable panes, themes and results.
- **Classic view** (`ClassicDescription.tsx`): the first version, with the Ace editor.

Each view is loaded only when it is used, because the editors are large. Code is kept in the browser's local storage, per problem and language, and both views share it.

**Run** tries the code on the sample tests, or on your own input if that is selected, and shows what it prints. **Submit** judges it on all tests. In the editor, the shortcuts are Cmd/Ctrl+' and Cmd/Ctrl+Enter.

Next to the statement, you can bookmark a problem, add it to a list and write notes. Notes save themselves a moment after the last key. The Discuss tab has solutions and questions of others, and an accepted submission has a button to share it.

What users write is Markdown. `components/UserText.tsx` shows HTML as text and loads no images, because their owner would learn who reads them.

## Submitting again

**Edit and submit again** on a submission opens its problem with that code in that language, and does not submit it. If you had other code there, you can bring it back. `src/utils/handOver.ts` hands the code over in memory, so a reload keeps your latest changes.

## Admin panel

`src/pages/Admin` is only loaded when it is opened. `sections.ts` lists its pages with the permission each one needs: dashboard, problems, contests, submissions, reports, users, judge, settings and audit log. That only hides them: the services check every request themselves.

A problem is edited in `Admin/problem`. **Save** makes a new version, and if someone else saved in the meantime, says so instead of overwriting it. Unsaved changes stay in the browser's local storage, so a reload loses nothing.

Filters and page numbers are in the address, so a view can be bookmarked or sent to someone.

## Contests

`src/api/contests.ts` keeps how far the server's clock is ahead of the browser's, so countdowns are right even if the computer's clock isn't. A contest is loaded again when it starts, freezes or ends.

A problem in a contest uses the same editor, but has no editorial, discussion, notes or link to share.

Organizers work in `Admin/contest`.

## Data and colors

`src/api/queries.ts` lists what pages load. Everything that a new submission changes has a key that starts with `submissions`, and is loaded again after a verdict. While a submission has none, its page asks every 1.5 seconds.

The colors are in `src/theme.css`, light and dark. The button in the top bar and the theme of the editor change both.

## Login

`src/api/session.ts` knows who is logged in. The access token is only kept in memory. After a reload, the browser gets a new one with a cookie that scripts can't read. If a request is refused with a 401, it is tried once more with a new token.

Guests can read problems and write code. **Run** and **Submit** ask them to log in, and their code is still there afterwards.

## Notifications

`SocketProvider` keeps one connection for all pages. When a notification arrives, the bell and the page it is about load again. `describeNotification` in codedex-shared makes the sentences, so they are the same in emails.

## Live results

`useSubmission` and `useRun` send the code to the submission service, then listen for progress and the result over Socket.io. What they share is in `useLiveResult`. In case the socket drops, they also ask the submission service every 3 seconds. The event names and message formats come from [codedex-shared](https://github.com/vdroid1331/codedex-shared).
