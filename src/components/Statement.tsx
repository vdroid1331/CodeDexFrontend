import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import useSavedToggle from "../hooks/useSavedToggle";
import { formulas } from "../utils/formulas";
import toImageUrl from "../utils/imageUrl";

/** Markdown of a problem, the same for its readers and in the editor's preview. */
function Statement({ markdown }: { markdown: string }) {
  // Some drawings are black on transparent, which is hard to see on a dark background
  const [whiteImages, setWhiteImages] = useSavedToggle("codedex.whiteImageBackground", true);
  return (
    <>
      {/!\[[^\]]*\]\(/.test(markdown) && (
        <label className="ws-check mb-4">
          <input type="checkbox" checked={whiteImages} onChange={(e) => setWhiteImages(e.target.checked)} />
          White background behind images
        </label>
      )}
      <div className={`ws-statement ${whiteImages ? "ws-white-images" : ""}`}>
        {/* Safe as it is: ReactMarkdown shows HTML as text and drops javascript: links */}
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={formulas} urlTransform={toImageUrl}>{markdown}</ReactMarkdown>
      </div>
    </>
  );
}

export default Statement;
