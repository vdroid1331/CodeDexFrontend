# CodeDex frontend

The React app of CodeDex: find a problem, write a solution in C, C++, Go, Java, Python, JavaScript, TypeScript, Kotlin, SQL, Pandas, PyTorch or Bash, and watch it being judged live. [codedex-infra](https://github.com/vdroid1331/codedex-infra) explains how to run it with the services it needs.

Built with React, TypeScript, Vite, TanStack Query, Tailwind CSS and DaisyUI.

## Run it

You need Node.js 24, and the services running.

    npm install
    cp .env.example .env
    npm run dev

Then open http://localhost:5173. `.env` holds the addresses of the problem, submission, socket, auth and AI services.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Type check and production build |
| `npm run lint` | ESLint |
| `npm run check:pages` | Checks the problems about pages and the projects for the browser in `../code-dex-problem-service` in the installed Chrome: solutions have to pass, and typical mistakes have to fail. `npm run check:pages -- stars` only checks those with "stars" in their title, and `LOUD=1` also says why something failed |
| `npm run test:e2e` | Tests in the installed Chrome. They need the whole system, with its test payments: `E2E_URL` and `E2E_MAIL_URL` say where, if not at http://localhost:8080 and http://localhost:8025. The admin and contest tests use Docker Compose to make an admin and to move a contest in time, in `../codedex-infra`, or in `E2E_INFRA` |

## Pages

| Address | What |
|---|---|
| `/` | What CodeDex is for guests. For users: study plans, topics, the daily problem, what to solve next, a calendar and the latest posts |
| `/problems` | All problems, with search, filters and what you solved |
| `/problems/:slug` | One problem, with the editor, or a question with options, a number, a text or the steps of a system design, or a page to write, with its preview and tests |
| `/contests`, `/contests/:id` | Contests, with their problems, standings and announcements |
| `/contests/:id/problems/:problemId` | A problem in a contest, with the time that is left |
| `/interviews`, `/interviews/:id` | Practice interviews: random problems and a clock, and afterwards a score |
| `/loops`, `/loops/:slug` | All rounds of an interview for a role or a company, and where that was reported |
| `/loops/runs/:id` | A loop of the user: start or skip the next round, and the report at the end |
| `/interviews/:id/problems/:problemId` | A problem in an interview, without anything that helps |
| `/tests`, `/tests/:id` | Timed tests: questions with one clock, and afterwards the marks and what was right |
| `/pair/:roomId` | A problem that several users solve in the same editor |
| `/premium` | What premium has, the plans and your orders |
| `/ratings` | The best users in contests |
| `/lists`, `/lists/:id`, `/lists/:id/edit` | Study plans as cards with covers, such as LeetCode 75, NeetCode 150, Striver's A2Z and those for interviews at companies, and lists from others and your own. "Asked recently" has what companies asked in the last six months, with a table of the topics. The page of a plan has its sections to open, your progress and similar plans |
| `/learn`, `/learn/:slug` | Roadmaps as cards, and articles by topic. Each article ends with a few questions, which count like on their own pages |
| `/roadmaps/:slug` | The steps of a roadmap with lines between them, or as a list on a phone. A click on a step shows what to read and solve. `#step` in the address opens one |
| `/projects/:slug/workspace` | A project that is built here: milestones, files, the page or the output, and tests. Files save themselves, for guests in this browser |
| `/projects`, `/projects/:slug` | Projects by track and level. Each has milestones with a checklist, and the addresses of your code. A finished one is shown to others from here, as a post that also appears on the profile |
| `/stories`, `/stories/new`, `/stories/:id` | Your own stories for interviews, in the STAR form, and which questions they answer. Nobody else can read them. On a question about behavior, one click takes a story as the answer |
| `/notes` | Your notes about problems |
| `/coins` | How to earn coins, the store, and what was earned and spent |
| `/discuss`, `/discuss/:id`, `/discuss/new`, `/discuss/:id/edit` | Posts by topic, such as interviews and compensation, questions and solutions, with votes, comments and replies |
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

The editor settings (theme, font size, tab size, wrapping and scope lines) are kept in the browser, too. The submission and admin editors follow them, and the classic view follows the one for scope lines.

**Run** tries the code on the sample tests, or on your own input if that is selected, and shows what it prints. **Submit** judges it on all tests. In the editor, the shortcuts are Cmd/Ctrl+' and Cmd/Ctrl+Enter.

**Problem list** (or Cmd/Ctrl+]) slides in from the left and opens where the current problem is. Scrolling to either end adds the page before or after. It can be searched, sorted and filtered, and the buttons for the previous, the next and a random problem stay within what it shows, until the browser tab is closed. It isn't there in contests, interviews and rooms, and a phone only has the button for the list. The code is in `src/pages/Description/list`.

Next to the statement, you can bookmark a problem, add it to a list and write notes. Notes save themselves a moment after the last key. The **Solutions** tab has what others shared, by language and tag, and opens it next to the editor. The **Discuss** tab has comments about the problem, and questions. An accepted submission has a button to share it.

What users write is Markdown. `components/UserText.tsx` shows HTML as text and loads no images, because their owner would learn who reads them. `components/ProjectFacts.tsx` shows the addresses of a project as links with their full host, and loads nothing from them either.

Projects in the browser have many files. `frame/bundle.ts` follows the imports from `index.html`, like Vite does, and `frame/inside.js` runs each file as a script of its own, so that errors name the file and the line. Only `react` and `react-dom` can be imported as packages. Nothing is loaded from elsewhere. Posts show what others have built, and it only runs after a click, in the same locked frame. A rule in `index.html` (`frame-src 'none'`) keeps that frame from going to another site.

Projects in the sandbox have the same page, but the judge runs them (`src/api/projectRuns.ts`). It takes the files that are saved, so the page saves first. Guests can write, but have to log in to run.

## AI feedback

The **Hints** tab of a problem has three hints that are opened one by one. After a submission, there is **Explain my failure** or **Review my code**, also on its page. All of them say who sees the code and how many requests are left. Without a configured model, or when an admin has turned it off, the buttons aren't there.

`AIFeedback.tsx` is about code, and `Coaching.tsx` about written answers and stories. Nothing is sent before a user clicks, and the note below the button says to whom. `useAIFeedback` asks, and waits for the answer from the socket. It also asks the server now and then, in case the connection was lost.

## Similar problems

`src/components/SimilarProblems.tsx` shows them below the statement, closed at first, because a name can already say how to solve this one. After an accepted solution, `TryNext` shows up to three that the user hasn't solved. Both are missing in contests and interviews, and in the classic view.

## Submitting again

**Edit and submit again** on a submission opens its problem with that code in that language, and does not submit it. If you had other code there, you can bring it back. `src/utils/handOver.ts` hands the code over in memory, so a reload keeps your latest changes.

## Questions and timed tests

`src/pages/Questions` has the page of a question and the tests. `AnswerFields.tsx` shows the options, the number or the text in both, and in the preview of the admin panel. The page never knows what is right before the user has answered.

Some questions have other numbers for each user and day (`question.day`). After somebody logs in or out, these are loaded again, and an old answer shows what was asked then.

`components/Chart.tsx` draws the `chart` blocks of a statement, with HTML and SVG and no library. The values are next to the marks, or shown after a tap where there is no room, and below is a table with the same numbers. The colors are `--series-1` to `--series-6` in `src/theme.css`: they were chosen for each theme so that people with color blindness can tell them apart.

What is typed but not sent stays in the browser. In a test, `useTestAnswers` sends each change to the server a moment later, so a test goes on after a reload or on another device.

## Problems about pages

`src/pages/Pages` has the editor for HTML, CSS and JavaScript, the preview and the tests. Both are drawn in a frame of `src/frame`:

- `document.ts` puts the files together. JSX is compiled by [Sucrase](https://github.com/alangpierce/sucrase), and React comes as text, because the frame can't load anything.
- `inside.js` runs in the frame before the code of users. It has what tests need, such as `click`, `type` and `box`, answers requests that a test expects, and can move the clock.
- `runTests.ts` starts a new frame for each test, so none sees what another one left.

The frame has `sandbox="allow-scripts allow-forms"` and a strict Content Security Policy: no cookies, storage, network or access to the page around it. A loop without an end is stopped after some seconds. Chrome runs such a frame as a process of its own. In a browser that doesn't, the tab can hang: after a reload, the preview waits until it is asked to draw.

## System design

`DesignFields.tsx` has the seven steps of a question about system design, and `src/pages/Interviews/DesignInterview.tsx` shows them next to the interviewer. What isn't sent yet, with the drawing, stays in the browser (`src/hooks/useAnswerDraft.ts`).

The drawing board is [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT), in `src/components/drawing`. It is big, so it is only loaded once somebody opens the step with the drawing, or an answer that has one. By itself, it would get its fonts from another server: the plugin `drawingFonts` in `vite.config.ts` adds them to the build, and nginx serves them below `/excalidraw/fonts`. The AI interviewer never gets the picture, only the names of the boxes and the arrows between them.

`overrides` in `package.json` give Excalidraw newer versions of three packages, because those it asks for have known security problems.

## Admin panel

`src/pages/Admin` is only loaded when it is opened. `sections.ts` lists its pages with the permission each one needs: dashboard, problems, contests, submissions, reports, users, judge, AI, settings and audit log. That only hides them: the services check every request themselves.

A problem is edited in `Admin/problem`. **Save** makes a new version, and if someone else saved in the meantime, says so instead of overwriting it. Unsaved changes stay in the browser's local storage, so a reload loses nothing. Questions have the tab **Answer** instead of code and tests, and **Upload questions** adds many of them from a JSON file.

The AI only suggests. **Draft with AI** writes a problem from a topic, **Suggest tests** writes code that makes inputs, and **Compare them with AI** describes two solutions of a contest that look alike. People see and change it first, and nothing is made, published or decided until they press a button.

Filters and page numbers are in the address, so a view can be bookmarked or sent to someone.

## Contests

`src/api/contests.ts` keeps how far the server's clock is ahead of the browser's, so countdowns are right even if the computer's clock isn't. A contest is loaded again when it starts, freezes or ends.

A problem in a contest uses the same editor, but has no editorial, discussion, notes or link to share.

Organizers work in `Admin/contest`.

## Interviews

`src/pages/Interviews/Interviewer.tsx` is a tab next to the problem, where an AI asks about the user's ideas and code. `useInterviewChat` keeps the conversation. Once the interview is over, `Feedback.tsx` shows what the AI thinks of it, apart from the score, and what was said. Without AI, both are missing. The classic view doesn't have the tab.

`src/api/interviews.ts` knows the server's clock, too. Code in an interview has drafts of its own, so it starts without what you wrote before.

`During` (`src/pages/Description/during.ts`) is all that the editor knows about contests, interviews and rooms: what is sent along, the bar above the problem, and whether there is help.

Questions about the user are in `TalkInterview.tsx`, and pages in `src/pages/Pages/PageProblem.tsx`, without the tabs that help. Neither has an interviewer.

`src/pages/Loops` has the loops. A round opens the same pages as a practice interview or a timed test, and these lead back to the loop.

## Coding together

**Code together** on a problem opens a room with your code. Everyone who gets the link can write in it, choose the language and run the code, and all see the results.

`usePairRoom` keeps the shared document ([Yjs](https://github.com/yjs/yjs)) and sends changes over the Socket.io connection. After a lost connection, both sides send each other what they missed. `y-monaco` connects it with the editor. It asks for an old address of Monaco, which `vite.config.ts` maps to the current one. The classic view can't share code.

## SQL problems

They can be solved in PostgreSQL, MySQL and Pandas. What a solution finds is shown as a table. The statement's inputs are the SQL that makes the tables, and your own input can be, too.

## Problems about files

They can only be solved in Bash. The input is what the file contains, also for your own input.

## Formulas

In statements, editorials, posts and comments, a block that starts with ```` ```math ```` is a formula in LaTeX, and so is `` `\(x^2\)` `` within a line (`src/utils/formulas.tsx`). [KaTeX](https://katex.org) draws them. It is only loaded for pages that have some.

## Diagrams

A block that starts with ```` ```mermaid ```` is drawn by [Mermaid](https://mermaid.js.org), which is also only loaded when needed (`src/components/Mermaid.tsx`). Its text is below the drawing, and shown instead of it if it has a mistake. Mermaid measures texts to make the boxes, so it gets the real font of the page, and waits until that is loaded. Users write diagrams, too, so Mermaid runs in its strict mode: HTML stays text, and links do nothing.

## Premium

**Buy** leads to the page of the payment provider, and back to `/premium?order=…`. That page waits until the server has heard from the provider, then gets a new access token with the new permissions.

## Study plans

`src/constants/plans.ts` says in which group of `/lists` a plan is, and which cover it has, by its title. Covers are SVG files of 320 × 200 in `src/assets/plans`: to change one, replace its file. A plan named "Google Interview" gets `companies/google.svg` by itself, and one without a cover gets `other.svg`. "Asked at Google" gets the same one, and companies without a logo get their name on a plain cover.

The covers are our own drawings. The logos in them come from [Simple Icons](https://simpleicons.org), and that of Yandex from [CoreUI](https://github.com/coreui/coreui-icons) (both CC0), and only say which company or tool a plan is about: they are trademarks of their owners, who have nothing to do with CodeDex.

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
