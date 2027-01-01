import type { ProblemListSummary } from "codedex-shared/contracts";

// Which group of the page a plan belongs to, and its cover, by its title. This is also their order there. To change a cover, replace its file in src/assets/plans
const COVERS = import.meta.glob<string>("../assets/plans/**/*.svg", { eager: true, import: "default" });

export const COMPANIES = "Companies";
export const GROUPS = [COMPANIES, "Interview preparation", "All rounds of an interview", "Roles", "In-depth topics", "Software design", "Aptitude and CS basics", "AI and machine learning", "SQL, Pandas and JavaScript", "NeetCode", "Striver (takeUforward)"];
const [, INTERVIEW, LOOPS, ROLES, TOPICS, DESIGN, BASICS, ML, LANGUAGES, NEETCODE, STRIVER] = GROUPS;

const PLANS: Record<string, { cover: string; group?: string }> = {
  "LeetCode 75": { cover: "leetcode-75", group: INTERVIEW },
  "Top Interview 150": { cover: "top-interview-150", group: INTERVIEW },
  "Blind 75": { cover: "blind-75", group: INTERVIEW },
  "Top 100 Liked": { cover: "top-100-liked", group: INTERVIEW },
  "Premium Algo 100": { cover: "premium-algo-100", group: INTERVIEW },
  "Behavioral and HR Interviews": { cover: "behavioral-and-hr", group: INTERVIEW },
  "All Rounds in 30 Days": { cover: "all-rounds-in-30-days", group: LOOPS },
  "Placement Season": { cover: "placement-season", group: LOOPS },
  "All Rounds: Weekend Loop": { cover: "weekend-loop", group: LOOPS },
  "All Rounds: Campus Placement": { cover: "campus-placement", group: LOOPS },
  "SDE Intern": { cover: "sde-intern", group: ROLES },
  "SDE 1": { cover: "sde-1", group: ROLES },
  "SDE 2": { cover: "sde-2", group: ROLES },
  "Data Engineer": { cover: "data-engineer", group: ROLES },
  "Data Analyst": { cover: "data-analyst", group: ROLES },
  "AI Engineer": { cover: "ai-engineer", group: ROLES },
  "Backend Engineer": { cover: "backend-engineer", group: ROLES },
  "Frontend Engineer": { cover: "frontend-engineer", group: ROLES },
  "ML Engineer": { cover: "ml-engineer", group: ROLES },
  "Forward Deployed Engineer": { cover: "forward-deployed-engineer", group: ROLES },
  "Mobile Engineer": { cover: "mobile-engineer", group: ROLES },
  "NeetCode 150": { cover: "neetcode-150", group: NEETCODE },
  "NeetCode 250": { cover: "neetcode-250", group: NEETCODE },
  "Striver's A2Z Sheet": { cover: "striver-a2z", group: STRIVER },
  "Striver's 180": { cover: "striver-180", group: STRIVER },
  "Striver's 150": { cover: "striver-150", group: STRIVER },
  "Striver's 75": { cover: "striver-75", group: STRIVER },
  "First Steps": { cover: "first-steps", group: TOPICS },
  "Programming Skills": { cover: "programming-skills", group: TOPICS },
  "Two Pointers": { cover: "two-pointers", group: TOPICS },
  "Sliding Window": { cover: "sliding-window", group: TOPICS },
  "Prefix Sum": { cover: "prefix-sum", group: TOPICS },
  "Stacks and Monotonic Stacks": { cover: "stacks-and-monotonic-stacks", group: TOPICS },
  "Linked Lists": { cover: "linked-lists", group: TOPICS },
  "Binary Search": { cover: "binary-search", group: TOPICS },
  "Binary Trees": { cover: "binary-trees", group: TOPICS },
  "Heaps": { cover: "heaps", group: TOPICS },
  "Intervals": { cover: "intervals", group: TOPICS },
  "Greedy Algorithms": { cover: "greedy-algorithms", group: TOPICS },
  "Backtracking": { cover: "backtracking", group: TOPICS },
  "SQL from Zero": { cover: "sql-from-zero", group: LANGUAGES },
  "SQL 50": { cover: "sql-50", group: LANGUAGES },
  "Advanced SQL 50": { cover: "advanced-sql-50", group: LANGUAGES },
  "Introduction to Pandas": { cover: "introduction-to-pandas", group: LANGUAGES },
  "30 Days of Pandas": { cover: "30-days-of-pandas", group: LANGUAGES },
  "30 Days of JavaScript": { cover: "30-days-of-javascript", group: LANGUAGES },
  "Dynamic Programming": { cover: "dynamic-programming", group: TOPICS },
  "Dynamic Programming Grandmaster": { cover: "dynamic-programming-grandmaster", group: TOPICS },
  "Bitmasks, Games and State Search": { cover: "bitmasks-games-and-state-search", group: TOPICS },
  "Graph Theory": { cover: "graph-theory", group: TOPICS },
  "Union Find": { cover: "union-find", group: TOPICS },
  "Advanced Graphs": { cover: "advanced-graphs", group: TOPICS },
  "Tries and String Matching": { cover: "tries-and-string-matching", group: TOPICS },
  "Bit Manipulation": { cover: "bit-manipulation", group: TOPICS },
  "Math and Number Theory": { cover: "math-and-number-theory", group: TOPICS },
  "Segment Trees and Range Queries": { cover: "segment-trees-and-range-queries", group: TOPICS },
  "Design Data Structures": { cover: "design-data-structures", group: TOPICS },
  "System Design": { cover: "system-design", group: DESIGN },
  "Low-Level Design": { cover: "low-level-design", group: DESIGN },
  "Design Patterns": { cover: "design-patterns", group: DESIGN },
  "Aptitude for Placement Tests": { cover: "aptitude", group: BASICS },
  "Logical Reasoning": { cover: "logical-reasoning", group: BASICS },
  "Data Interpretation": { cover: "data-interpretation", group: BASICS },
  "Verbal Ability": { cover: "verbal-ability", group: BASICS },
  "Word Problems": { cover: "word-problems", group: BASICS },
  "CS Basics for Interviews": { cover: "cs-basics", group: BASICS },
  "CS Interview Questions": { cover: "cs-interview-questions", group: BASICS },
  "What Does It Print?": { cover: "output-of-code", group: BASICS },
  "JavaScript Questions": { cover: "javascript-questions", group: BASICS },
  "NumPy and PyTorch": { cover: "numpy-and-pytorch", group: ML },
  "Tensor Puzzles": { cover: "tensor-puzzles", group: ML },
  "Machine Learning": { cover: "machine-learning", group: ML },
  "Data Science and Statistics": { cover: "data-science-and-statistics", group: ML },
  "Maths for Machine Learning": { cover: "maths-for-machine-learning", group: ML },
  "Deep Learning": { cover: "deep-learning", group: ML },
  "Deep Learning Techniques": { cover: "deep-learning-techniques", group: ML },
  "Train Better Networks": { cover: "train-better-networks", group: ML },
  "Learn With Few Labels": { cover: "learn-with-few-labels", group: ML },
  "Small and Fast Models": { cover: "small-and-fast-models", group: ML },
  "Computer Vision": { cover: "computer-vision", group: ML },
  "Build an LLM from Scratch": { cover: "build-an-llm-from-scratch", group: ML },
  "Build a Language Model": { cover: "build-a-language-model", group: ML },
  "NLP From the Beginning": { cover: "nlp-from-the-beginning", group: ML },
  "NLP Interview": { cover: "nlp-interview", group: ML },
  "Generative Models": { cover: "generative-models", group: ML },
  "Reinforcement Learning": { cover: "reinforcement-learning", group: ML },
  "Search and Recommendations": { cover: "search-and-recommendations", group: ML },
  "Research Papers": { cover: "research-papers", group: ML },
  "Papers in NLP": { cover: "papers-in-nlp", group: ML },
  "Deep-ML": { cover: "deep-ml", group: ML },
};

/** The large cards at the top, in this order. */
const FEATURED = ["LeetCode 75", "NeetCode 150", "Striver's A2Z Sheet", "SQL 50", "Build a Language Model", "Dynamic Programming", "30 Days of JavaScript", "Graph Theory", "First Steps"];

/** Of "Google Interview", "Google Spring '23 High Frequency", "Asked at Google" and "All Rounds: Google SDE 1 (L3)". */
export const companyOf = (title: string) =>
  title.match(/^(.+?) (?:Interview|Spring '\d\d High Frequency)$/)?.[1] ?? title.match(/^Asked at (?!Many Companies$)(.+)$/)?.[1] ?? title.match(/^All Rounds: (.+?)(?: SDE [12].*| Graduate| on Campus|, by .+)$/)?.[1];

/** The plan of a role has the same cover as that of all its rounds. */
const roleOf = (title: string) => title.match(/^All Rounds: (.+)$/)?.[1] ?? "";

const logoOf = (title: string) => {
  const company = companyOf(title);
  return company && COVERS[`../assets/plans/companies/${company.toLowerCase()}.svg`];
};

/** For companies without a logo here: their name. New ones can come with every update of the recent plans. */
const nameCoverOf = (title: string) => {
  const name = /^(Asked at|All Rounds:) /.test(title) && companyOf(title);
  if (!name) return undefined;
  const text = name.replace(/[&<>]/g, (character) => `&#${character.charCodeAt(0)};`);
  const size = Math.min(44, Math.round(460 / name.length));
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><path fill="#171b23" d="M0 0h320v200H0z"/><text x="160" y="100" fill="#fff" font-family="Helvetica, Arial, sans-serif" font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central">${text}</text></svg>`,
  )}`;
};

export const groupOf = (title: string) => PLANS[title]?.group ?? (PLANS[roleOf(title)] ? LOOPS : logoOf(title) || (roleOf(title) && companyOf(title)) ? COMPANIES : undefined);
/** In the order from above. Others, such as those of companies, stay as they are. */
export const inGroup = (plans: ProblemListSummary[], group: string | undefined) => {
  const titles = Object.keys(PLANS);
  return plans.filter(({ title }) => groupOf(title) === group).sort((a, b) => titles.indexOf(a.title) - titles.indexOf(b.title));
};
export const coverOf = (title: string) => logoOf(title) || nameCoverOf(title) || COVERS[`../assets/plans/${(PLANS[title] ?? PLANS[roleOf(title)])?.cover ?? "other"}.svg`];
export const pickFeatured = (plans: ProblemListSummary[]) => FEATURED.flatMap((title) => plans.find((plan) => plan.title === title) ?? []);
