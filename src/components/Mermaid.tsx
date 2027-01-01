import mermaid from "mermaid";
import { useEffect, useId, useState } from "react";

import { usePageTheme } from "../hooks/useEditorSettings";

const FONT_SIZE = "14px";

/** Mermaid calculates with colors, so it needs their values. */
function readColors() {
  const style = getComputedStyle(document.documentElement);
  const color = (name: string) => style.getPropertyValue(`--${name}`).trim();
  return {
    background: color("panel"),
    primaryColor: color("raised"),
    primaryTextColor: color("text"),
    primaryBorderColor: color("muted"),
    secondaryColor: color("raised"),
    tertiaryColor: color("panel"),
    lineColor: color("muted"),
    textColor: color("text"),
  };
}

/** Users write diagrams, too: "strict" shows HTML as text, and turns links and clicks off. */
async function draw(id: string, text: string, isDark: boolean) {
  // It measures the text to make the boxes. So it needs the real font, which has to be here already: with "inherit", the text wouldn't fit
  const { fontFamily } = getComputedStyle(document.body);
  await Promise.all(["400", "700"].map((weight) => document.fonts.load(`${weight} ${FONT_SIZE} ${fontFamily}`)));
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    suppressErrorRendering: true,
    maxTextSize: 10000,
    maxEdges: 200,
    theme: "base",
    themeVariables: { ...readColors(), darkMode: isDark, fontFamily, fontSize: FONT_SIZE },
    fontFamily,
    // Their own size, and scrolling if that is too wide. Otherwise the text would be tiny on a phone
    ...Object.fromEntries(["class", "flowchart", "sequence", "state", "er"].map((kind) => [kind, { useMaxWidth: false }])),
  });
  return (await mermaid.render(id, text)).svg;
}

// It can only draw one at a time
let last: Promise<unknown> = Promise.resolve();

function Mermaid({ text }: { text: string }) {
  const { isDark } = usePageTheme();
  const id = `diagram-${useId().replace(/\W/g, "")}`;
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let isCurrent = true;
    const drawing = last.then(() => draw(id, text, isDark));
    last = drawing.catch(() => {});
    drawing.then(
      (svg) => isCurrent && setSvg(svg),
      () => isCurrent && setSvg(null)
    );
    return () => {
      isCurrent = false;
    };
  }, [id, text, isDark]);

  if (svg === null) return <pre>{text}</pre>;
  return (
    <figure className="diagram">
      <div role="img" aria-label="Diagram. Its text is below" dangerouslySetInnerHTML={{ __html: svg }} />
      <details>
        <summary>Show as text</summary>
        <pre>{text}</pre>
      </details>
    </figure>
  );
}

export default Mermaid;
