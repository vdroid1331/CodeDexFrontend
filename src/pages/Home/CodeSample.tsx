import { type Language } from "codedex-shared/contracts";
import { useState } from "react";

import Icon from "../../components/Icon";
import { languageName } from "../../utils/format";

/** The same small problem in some of the languages. */
const SAMPLES: Partial<Record<Language, string>> = {
  PYTHON: `class Solution:
    def climbStairs(self, n: int) -> int:
        a, b = 1, 1
        for _ in range(n):
            a, b = b, a + b
        return a`,
  CPP: `class Solution {
public:
    int climbStairs(int n) {
        int a = 1, b = 1;
        while (n--) b = exchange(a, b) + b;
        return a;
    }
};`,
  JAVA: `class Solution {
    public int climbStairs(int n) {
        int a = 1, b = 1;
        while (n-- > 0) b = a + (a = b);
        return a;
    }
}`,
  GO: `func climbStairs(n int) int {
    a, b := 1, 1
    for range n {
        a, b = b, a+b
    }
    return a
}`,
  SQL: `SELECT team, max(salary) AS highest
FROM employees
GROUP BY team
HAVING count(*) >= 3
ORDER BY highest DESC;`,
};

const TOKENS = /\b(class|def|for|in|return|public|int|while|func|range|self|SELECT|AS|FROM|GROUP|BY|HAVING|ORDER|DESC)\b|\b(\d+)\b|([A-Za-z]+)(?=\()/g;

/** Keywords, numbers and the names of functions in color. The big editors would be too much here. */
function colored(code: string) {
  const parts = [];
  let end = 0;
  for (const match of code.matchAll(TOKENS)) {
    parts.push(code.slice(end, match.index));
    parts.push(
      <span key={match.index} className={match[1] ? "code-keyword" : match[2] ? "code-number" : "code-name"}>
        {match[0]}
      </span>
    );
    end = match.index + match[0].length;
  }
  return [...parts, code.slice(end)];
}

function CodeSample() {
  const [language, setLanguage] = useState<Language>("PYTHON");
  return (
    <figure className="code-sample" aria-label="Example of a solution">
      <div className="flex gap-1 overflow-x-auto border-b border-white/10 p-2" role="group" aria-label="Language">
        {(Object.keys(SAMPLES) as Language[]).map((value) => (
          <button key={value} aria-pressed={value === language} onClick={() => setLanguage(value)}>
            {languageName(value)}
          </button>
        ))}
      </div>
      <pre>{colored(SAMPLES[language] ?? "")}</pre>
      <figcaption>
        <Icon name="solved" />
        Accepted
      </figcaption>
    </figure>
  );
}

export default CodeSample;
