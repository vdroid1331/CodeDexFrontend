import { useQuery } from "@tanstack/react-query";
import { storyToText } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { useUser } from "../../api/session";
import { fetchStory, storiesQuery } from "../../api/stories";
import Pagination from "../../components/Pagination";
import useAction from "../../hooks/useAction";

type YourStoriesProps = {
  problemId: string;
  /** Takes the text of a story as the answer */
  onUse: (text: string) => void;
  /** Whether there is text that would be lost */
  hasText: boolean;
};

/** Above a question about behavior: the stories of the user that answer it. */
function YourStories({ problemId, onUse, hasText }: YourStoriesProps) {
  const user = useUser();
  const [page, setPage] = useState(1);
  const { data } = useQuery(storiesQuery(user?.id, { page, problemId, limit: 5 }));
  const { run, isBusy, error } = useAction();
  if (!user || !data) return null;
  const use = (id: string) =>
    run(async () => {
      const text = storyToText(await fetchStory(id));
      if (text && (!hasText || window.confirm("Replace what you have written here with this story?"))) onUse(text);
    });
  return (
    <section className="mb-4" aria-label="Your stories">
      <h2 className="ws-label">Your stories</h2>
      {data.items.length > 0 && (
        <ul className="row-list mb-2">
          {data.items.map(({ id, title }) => (
            <li key={id} className="flex flex-wrap items-center gap-2 px-4 py-2">
              <Link className="link min-w-0 flex-1 [overflow-wrap:anywhere]" to={`/stories/${id}`}>
                {title}
              </Link>
              <button type="button" className="btn btn-sm" aria-label={`Use ${title}`} disabled={isBusy} onClick={() => use(id)}>
                Use it
              </button>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
      {error && (
        <p role="alert" className="ws-bad mb-2 text-sm">
          {error}
        </p>
      )}
      <p className="ws-muted text-sm">
        {data.items.length === 0 && "No story of yours is linked to this question. "}
        <Link className="link" to={`/stories/new?for=${problemId}`}>
          Write a story
        </Link>
        {" or "}
        <Link className="link" to="/stories">
          link one you have
        </Link>
        .
      </p>
    </section>
  );
}

export default YourStories;
