import type { Answer, PageFiles, PageTest } from "codedex-shared/contracts";

import Icon from "../../components/Icon";
import { PAGE_FILES } from "../../constants/pageFiles";

/** The files of a page, one below the other. */
export function Files({ files }: { files: PageFiles }) {
  return PAGE_FILES.filter(({ id }) => files[id]?.trim()).map(({ id, name }) => (
    <section key={id} aria-label={name} className="mb-4">
      <h3 className="ws-label">{name}</h3>
      <pre className="ws-block !max-h-none">{files[id]!.trim()}</pre>
    </section>
  ));
}

/** A page that was sent, with the tests it passed then. */
function PageAnswer({ tests, answer: { files, passed }, solution }: { tests: PageTest[]; answer: Extract<Answer, { type: "page" }>; solution?: PageFiles }) {
  return (
    <>
      {/* Later, a problem may have other tests */}
      {passed.length === tests.length && (
        <ul className="flex flex-col gap-1">
          {tests.map(({ name }, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className={`mt-0.5 flex-none ${passed[i] ? "ws-good" : "ws-bad"}`}>
                <Icon name={passed[i] ? "solved" : "remove"} />
                <span className="sr-only">{passed[i] ? "Passed:" : "Failed:"}</span>
              </span>
              {name}
            </li>
          ))}
        </ul>
      )}
      <div>
        <h2 className="mb-2">Your files</h2>
        <Files files={files} />
      </div>
      {solution && (
        <div>
          <h2 className="mb-2">One solution</h2>
          <Files files={solution} />
        </div>
      )}
    </>
  );
}

export default PageAnswer;
